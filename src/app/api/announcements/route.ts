import { NextRequest, NextResponse } from "next/server";
import { announcementController } from "@/controllers/announcementController";
import { requireUser } from "@/lib/session";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    return NextResponse.json({ announcements: await announcementController.list(user) });
  } catch (error) {
    return failure(error, "Gagal membaca pengumuman.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const announcement = await announcementController.save(user, await request.json());
    return NextResponse.json({ announcement }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat pengumuman.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const announcement = await announcementController.save(user, await request.json());
    return NextResponse.json({ announcement });
  } catch (error) {
    return failure(error, "Gagal mengubah pengumuman.");
  }
}
