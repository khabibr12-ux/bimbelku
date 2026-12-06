import { NextRequest, NextResponse } from "next/server";
import { scheduleController } from "@/controllers/scheduleController";
import { requireUser } from "@/lib/session";
import { scheduleModel } from "@/models/scheduleModel";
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
    const schedules = await scheduleModel.list({
      ...(user.role === "TUTOR" ? { tutorId: user.tutorId ?? "__unlinked__" } : {}),
      ...(user.role === "STUDENT" ? { studentId: user.studentId ?? "__unlinked__" } : {}),
    });
    const settings = user.role === "SUPER_ADMIN" || user.role === "ADMIN"
      ? await prisma.setting.findUnique({
          where: { id: "default" },
          select: {
            operatingDays: true,
            openingTime: true,
            closingTime: true,
            sessionMinutes: true,
            roomCount: true,
            roomCapacity: true,
            sdWeeklyFreq: true,
            smpWeeklyFreq: true,
          },
        })
      : undefined;
    return NextResponse.json({ schedules, ...(settings ? { settings } : {}) });
  } catch (error) {
    return failure(error, "Gagal membaca jadwal.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const schedule = await scheduleController.save(user, await request.json());
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat jadwal.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const schedule = await scheduleController.save(user, await request.json());
    return NextResponse.json({ schedule });
  } catch (error) {
    return failure(error, "Gagal mengubah jadwal.");
  }
}
