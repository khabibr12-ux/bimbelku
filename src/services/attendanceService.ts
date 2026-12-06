import { randomUUID } from "node:crypto";
import { AttendanceStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

type AttendanceInput = {
  scheduleId: string;
  studentId: string;
  date: Date;
  status: AttendanceStatus;
  makeUpScheduleId?: string;
  note: string;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export const attendanceService = {
  async record(user: SessionUser, input: AttendanceInput) {
    if (user.role !== Role.SUPER_ADMIN && user.role !== Role.ADMIN && user.role !== Role.TUTOR) {
      throw failure("Akses pencatatan absensi ditolak.", 403);
    }

    return prisma.$transaction(async tx => {
      const schedule = await tx.schedule.findUnique({
        where: { id: input.scheduleId },
        include: { students: true },
      });
      if (!schedule) throw failure("Jadwal tidak ditemukan.", 404);
      if (user.role === Role.TUTOR && schedule.tutorId !== user.tutorId) {
        throw failure("Tentor hanya dapat mengelola jadwal yang ditugaskan kepadanya.", 403);
      }
      const scheduledMakeUp = await tx.makeUpClass.findFirst({
        where: {
          scheduleId: input.scheduleId,
          studentId: input.studentId,
          date: input.date,
          status: "scheduled",
        },
        select: { id: true },
      });
      if (!schedule.students.some(enrollment => enrollment.studentId === input.studentId) && !scheduledMakeUp) {
        throw failure("Murid tidak terdaftar pada jadwal yang dipilih.", 400);
      }

      if (input.makeUpScheduleId && input.status !== AttendanceStatus.PERMIT) {
        throw failure("Kelas pengganti hanya dapat dijadwalkan saat mencatat izin.", 400);
      }

      if (input.status === AttendanceStatus.PERMIT) {
        const existing = await tx.attendance.findUnique({
          where: {
            scheduleId_studentId_date: {
              scheduleId: input.scheduleId,
              studentId: input.studentId,
              date: input.date,
            },
          },
          select: { id: true, status: true },
        });
        const monthStart = new Date(Date.UTC(input.date.getUTCFullYear(), input.date.getUTCMonth(), 1));
        const nextMonth = new Date(Date.UTC(input.date.getUTCFullYear(), input.date.getUTCMonth() + 1, 1));
        const monthlyLeaves = await tx.attendance.count({
          where: {
            studentId: input.studentId,
            status: AttendanceStatus.PERMIT,
            date: { gte: monthStart, lt: nextMonth },
            ...(existing ? { id: { not: existing.id } } : {}),
          },
        });
        if (monthlyLeaves >= 2) throw failure("Batas izin murid adalah dua kali per bulan.", 409);
        const dayIndex = input.date.getUTCDay();
        const day = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][dayIndex];
        if (schedule.day !== day) throw failure("Tanggal izin harus sesuai dengan hari jadwal yang ditinggalkan.", 400);
      }

      let makeUpSchedule: { id: string; day: string; level: string; students: Array<{ studentId: string }>; makeUps: Array<{ date: Date }> } | null = null;
      let makeUpDate: Date | null = null;
      if (input.makeUpScheduleId) {
        const leaveDate = new Date(Date.UTC(input.date.getUTCFullYear(), input.date.getUTCMonth(), input.date.getUTCDate()));
        const monday = new Date(leaveDate);
        monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
        const candidate = await tx.schedule.findUnique({
          where: { id: input.makeUpScheduleId },
          include: {
            students: { select: { studentId: true } },
            makeUps: {
              where: {
                date: { gte: monday, lt: new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000) },
                status: { in: ["scheduled", "attended"] },
              },
              select: { date: true },
            },
          },
        });
        const dayIndexes: Record<string, number> = {
          Senin: 1, Selasa: 2, Rabu: 3, Kamis: 4, Jumat: 5, Sabtu: 6,
        };
        const candidateDay = candidate ? dayIndexes[candidate.day] : undefined;
        const expectedDate = new Date(monday);
        if (candidateDay) expectedDate.setUTCDate(expectedDate.getUTCDate() + candidateDay - 1);
        const settings = await tx.setting.findUnique({ where: { id: "default" }, select: { roomCapacity: true } });
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        if (!candidate || !settings || candidate.id === schedule.id || candidate.level !== schedule.level ||
            !candidateDay || expectedDate <= leaveDate || expectedDate < today) {
          throw failure("Kelas pengganti tidak lagi memenuhi jenjang atau minggu yang dipilih.", 409);
        }
        const occupied = candidate.students.length + candidate.makeUps.filter(item => item.date.getTime() === expectedDate.getTime()).length;
        if (occupied >= settings.roomCapacity) throw failure("Kapasitas kelas pengganti sudah penuh.", 409);
        makeUpSchedule = candidate;
        makeUpDate = expectedDate;
      }

      const record = await tx.attendance.upsert({
        where: {
          scheduleId_studentId_date: {
            scheduleId: input.scheduleId,
            studentId: input.studentId,
            date: input.date,
          },
        },
        update: {
          status: input.status,
          note: input.note || null,
        },
        create: {
          id: `ATT-${randomUUID()}`,
          scheduleId: input.scheduleId,
          studentId: input.studentId,
          date: input.date,
          status: input.status,
          note: input.note || null,
        },
      });
      if (scheduledMakeUp) {
        await tx.makeUpClass.update({
          where: { id: scheduledMakeUp.id },
          data: { status: input.status === AttendanceStatus.PRESENT ? "attended" : "missed" },
        });
      }
      if (makeUpSchedule && makeUpDate) {
        if (await tx.makeUpClass.findUnique({ where: { leaveId: record.id } })) {
          throw failure("Kelas pengganti untuk izin ini sudah dijadwalkan.", 409);
        }
        await tx.makeUpClass.create({
          data: {
            id: `MU-${randomUUID()}`,
            leaveId: record.id,
            scheduleId: makeUpSchedule.id,
            studentId: input.studentId,
            date: makeUpDate,
          },
        });
      }
      const sessionHadAttendance = await tx.attendance.count({
        where: { scheduleId: schedule.id, date: input.date, status: AttendanceStatus.PRESENT },
      });
      if (sessionHadAttendance > 0) {
        await tx.tutorSession.upsert({
          where: { id: `SESSION-${schedule.id}-${input.date.toISOString().slice(0, 10)}` },
          update: { status: "completed", tutorId: schedule.tutorId },
          create: {
            id: `SESSION-${schedule.id}-${input.date.toISOString().slice(0, 10)}`,
            scheduleId: schedule.id,
            tutorId: schedule.tutorId,
            date: input.date,
            status: "completed",
          },
        });
      } else {
        await tx.tutorSession.upsert({
          where: { id: `SESSION-${schedule.id}-${input.date.toISOString().slice(0, 10)}` },
          update: { status: "cancelled", tutorId: schedule.tutorId },
          create: {
            id: `SESSION-${schedule.id}-${input.date.toISOString().slice(0, 10)}`,
            scheduleId: schedule.id,
            tutorId: schedule.tutorId,
            date: input.date,
            status: "cancelled",
          },
        });
      }
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Absensi dicatat",
          details: `${input.studentId} · ${input.date.toISOString().slice(0, 10)} · ${input.status}`,
        },
      });
      return record;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },
};
