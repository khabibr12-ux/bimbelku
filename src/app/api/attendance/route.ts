import { NextRequest, NextResponse } from "next/server";
import { attendanceController } from "@/controllers/attendanceController";
import { requireUser } from "@/lib/session";
import { attendanceModel } from "@/models/attendanceModel";
import { makeUpClassService } from "@/services/makeUpClassService";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR", "STUDENT"]);
    const params = request.nextUrl.searchParams;
    if (params.get("mode") === "make-up-options") {
      const studentId = params.get("studentId") || "";
      const scheduleId = params.get("scheduleId") || "";
      const dateText = params.get("date") || "";
      if (!studentId || !scheduleId || !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
        return NextResponse.json({ error: "Data pencarian kelas pengganti tidak valid." }, { status: 400 });
      }
      const date = new Date(`${dateText}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateText) {
        return NextResponse.json({ error: "Tanggal pencarian kelas pengganti tidak valid." }, { status: 400 });
      }
      const candidates = await makeUpClassService.candidates(user, studentId, scheduleId, date);
      return NextResponse.json({ candidates });
    }
    const attendance = await attendanceModel.list({
      ...(user.role === "TUTOR" ? { tutorId: user.tutorId ?? "__unlinked__" } : {}),
      ...(user.role === "STUDENT" ? { studentId: user.studentId ?? "__unlinked__" } : {}),
    });
    return NextResponse.json({ attendance });
  } catch (error) {
    return failure(error, "Gagal membaca absensi.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR"]);
    const record = await attendanceController.record(user, await request.json());
    return NextResponse.json({ attendance: record }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal mencatat absensi.");
  }
}
