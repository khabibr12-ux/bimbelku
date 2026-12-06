import { NextRequest, NextResponse } from "next/server";
import { scheduleEnrollmentController } from "@/controllers/scheduleEnrollmentController";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["STUDENT"]);
    const student = await prisma.student.findUnique({ where: { id: user.studentId ?? "__unlinked__" } });
    if (!student || student.status !== "ACTIVE") {
      return NextResponse.json({ schedules: [] });
    }
    const [availableSchedules, settings] = await Promise.all([
      prisma.schedule.findMany({
      where: {
        level: student.level,
        OR: [{ grades: { has: "*" } }, { grades: { has: student.grade } }],
        students: { none: { studentId: student.id } },
      },
      include: { tutor: true, students: true },
      orderBy: [{ day: "asc" }, { start: "asc" }],
      }),
      prisma.setting.findUnique({ where: { id: "default" }, select: { roomCapacity: true } }),
    ]);
    const schedules = availableSchedules.filter(schedule => schedule.students.length < (settings?.roomCapacity ?? 0));
    return NextResponse.json({ schedules });
  } catch (error) {
    return failure(error, "Gagal membaca jadwal yang tersedia.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["STUDENT"]);
    const schedule = await scheduleEnrollmentController.enroll(user, await request.json());
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal bergabung ke jadwal.");
  }
}
