import { AttendanceStatus } from "@prisma/client";
import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { attendanceService } from "@/services/attendanceService";

const schema = z.object({
  scheduleId: z.string().trim().min(1).max(100),
  studentId: z.string().trim().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["Hadir", "Izin", "Sakit", "Alfa"]),
  makeUpScheduleId: z.string().trim().min(1).max(100).optional(),
  note: z.string().trim().max(500).optional().default(""),
}).strict();

const statusMap: Record<string, AttendanceStatus> = {
  Hadir: AttendanceStatus.PRESENT,
  Izin: AttendanceStatus.PERMIT,
  Sakit: AttendanceStatus.SICK,
  Alfa: AttendanceStatus.ABSENT,
};

export const attendanceController = {
  async record(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      throw Object.assign(new Error("Data absensi tidak valid."), { status: 400 });
    }
    const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== parsed.data.date) {
      throw Object.assign(new Error("Tanggal absensi tidak valid."), { status: 400 });
    }
    return attendanceService.record(user, {
      scheduleId: parsed.data.scheduleId,
      studentId: parsed.data.studentId,
      date,
      status: statusMap[parsed.data.status],
      makeUpScheduleId: parsed.data.makeUpScheduleId,
      note: parsed.data.note,
    });
  },
};
