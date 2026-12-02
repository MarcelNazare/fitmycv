import { getSession } from "@/lib/get-session";
import { connectDB } from "@/utils/connect";
import ReferenceCV from "@/models/ReferenceCV";

export async function GET(request) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const cv = await ReferenceCV.findOne({ userId: session.user.id }).lean();

    if (!cv) {
      return Response.json({ data: null });
    }

    return Response.json({ data: cv });
  } catch (error) {
    console.error("Resume fetch error:", error);
    return Response.json({ error: "Failed to fetch resume" }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { basics, work, education, skills, rawText } = body;

    await connectDB();
    const cv = await ReferenceCV.findOneAndUpdate(
      { userId: session.user.id },
      { basics, work, education, skills, rawText },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    return Response.json({ data: cv });
  } catch (error) {
    console.error("Resume save error:", error);
    return Response.json({ error: "Failed to save resume" }, { status: 500 });
  }
}
