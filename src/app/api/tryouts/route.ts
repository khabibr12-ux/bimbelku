import { NextRequest, NextResponse } from "next/server";
import { tryoutController } from "@/controllers/tryoutController";
import { requireUser } from "@/lib/session";
import { tryoutModel } from "@/models/tryoutModel";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR", "STUDENT"]);
    const tryouts = await tryoutModel.list({
      ...(user.role === "TUTOR" ? { tutorId: user.tutorId ?? "__unlinked__" } : {}),
      ...(user.role === "STUDENT" ? { studentId: user.studentId ?? "__unlinked__" } : {}),
    });
    return NextResponse.json({ tryouts });
  } catch (error) {
    return failure(error, "Gagal membaca nilai.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR"]);
    const tryout = await tryoutController.record(user, await request.json());
    return NextResponse.json({ tryout }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal mencatat nilai.");
  }
}
