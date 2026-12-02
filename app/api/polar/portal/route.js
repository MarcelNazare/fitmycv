import { NextResponse } from "next/server";
import { getSession } from "@/lib/get-session";
import { Polar } from "@polar-sh/sdk";
import User from "@/models/User";
import { connectDB } from "@/utils/connect";

function getPolarClient() {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("POLAR_ACCESS_TOKEN is missing from environment variables");
  }
  return new Polar({
    accessToken,
    server: process.env.NODE_ENV === "production" ? "production" : "sandbox",
  });
}

export async function GET(request) {
  try {
    const session = await getSession(request);

    if (!session?.user?.email) {
      return NextResponse.redirect(new URL("/auth", request.url));
    }

    await connectDB();
    const user = await User.findOne({ email: session.user.email });

    if (!user?.polarCustomerId) {
      // Premium user missing customer ID -> data inconsistency, avoid redirect loop
      if (session.user.isPremium) {
        return NextResponse.redirect(
          new URL("/dashboard/profile?error=portal_failed", request.url)
        );
      }
      // Non-premium user -> send to checkout
      return NextResponse.redirect(new URL("/api/polar/checkout", request.url));
    }

    const polar = getPolarClient();
    const customerSession = await polar.customerSessions.create({
      customerId: user.polarCustomerId,
    });

    return NextResponse.redirect(customerSession.customerPortalUrl);
  } catch (error) {
    console.error("Polar portal error:", error);
    return NextResponse.redirect(
      new URL("/dashboard/profile?error=portal_failed", request.url)
    );
  }
}