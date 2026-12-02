import { getSession } from "@/lib/get-session";
import { connectDB } from "@/utils/connect";
import TailoredCV from "@/models/TailoredCV";

export async function GET(request, { params }) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    await connectDB();
    const cv = await TailoredCV.findOne({
      _id: id,
      userId: session.user.id,
    }).lean();

    if (!cv) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    return Response.json({ data: cv });
  } catch (error) {
    console.error("Tailored CV fetch error:", error);
    return Response.json({ error: "Failed to fetch tailored CV" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    await connectDB();
    const cv = await TailoredCV.findOneAndDelete({
      _id: id,
      userId: session.user.id,
    });

    if (!cv) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("Tailored CV delete error:", error);
    return Response.json({ error: "Failed to delete tailored CV" }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const body = await request.json();

    await connectDB();
    const cv = await TailoredCV.findOneAndUpdate(
      { _id: id, userId: session.user.id },
      { $set: body },
      { new: true, runValidators: true }
    ).lean();

    if (!cv) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    return Response.json({ data: cv });
  } catch (error) {
    console.error("Tailored CV update error:", error);
    return Response.json({ error: "Failed to update tailored CV" }, { status: 500 });
  }
}
