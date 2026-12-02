import { getSession } from "@/lib/get-session";
import { connectDB } from "@/utils/connect";
import User from "@/models/User";

export async function GET(request) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ isPremium: false }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(session.user.id).select("isPremium").lean();
    return Response.json({ isPremium: !!user?.isPremium });
  } catch (error) {
    console.error("Premium status error:", error);
    return Response.json({ error: "Failed to check premium status" }, { status: 500 });
  }
}
