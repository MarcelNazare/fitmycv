// middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export function middleware(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);
  const { pathname } = request.nextUrl;

  const isOnDashboard = pathname.startsWith("/dashboard");
  const isOnAuth = pathname === "/auth";

  if (isOnDashboard && !sessionCookie) {
    return NextResponse.redirect(new URL("/auth", request.url));
  }

  if (isOnAuth && sessionCookie) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/auth"],
};