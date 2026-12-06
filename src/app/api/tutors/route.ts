import { NextRequest, NextResponse } from "next/server";
import { tutorController } from "@/controllers/tutorController";
import { requireUser } from "@/lib/session";
import { tutorModel } from "@/models/tutorModel";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser();
    const tutors = user.role === "STUDENT"
      ? []
      : user.role === "TUTOR"
        ? user.tutorId ? [await tutorModel.findOwned(user.tutorId)].filter(Boolean) : []
        : await tutorModel.list();
    return NextResponse.json({ tutors });
  } catch (error) {
    return failure(error, "Gagal membaca tentor.");
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const tutor = await tutorController.create(await request.json());
    return NextResponse.json({ tutor }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat data tentor.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const account = await tutorController.manageAccount(await request.json());
    return NextResponse.json({ account });
  } catch (error) {
    return failure(error, "Gagal mengelola akun tentor.");
  }
}
