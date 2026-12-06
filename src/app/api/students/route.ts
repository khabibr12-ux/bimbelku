import { NextRequest, NextResponse } from "next/server";
import { studentController } from "@/controllers/studentController";
import { requireUser } from "@/lib/session";
import { studentModel } from "@/models/studentModel";
import { prisma } from "@/lib/prisma";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR", "STUDENT"]);
    const students = user.role === "STUDENT"
      ? user.studentId ? [await studentModel.findOwned(user.studentId)].filter(Boolean) : []
      : user.role === "TUTOR"
        ? await prisma.student.findMany({
            where: { schedules: { some: { schedule: { tutorId: user.tutorId ?? "__unlinked__" } } } },
            include: { family: true },
            orderBy: { name: "asc" },
          })
        : await studentModel.list();
    return NextResponse.json({ students });
  } catch (error) {
    return failure(error, "Gagal membaca murid.");
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const student = await studentController.create(await request.json());
    return NextResponse.json({ student }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat murid.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const student = await studentController.update(await request.json(), user);
    return NextResponse.json({ student });
  } catch (error) {
    return failure(error, "Gagal mengubah data murid.");
  }
}
