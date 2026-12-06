import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

const dayIndexes: Record<string, number> = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
};

function mondayOf(date: Date) {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday;
}

export const makeUpClassService = {
  async candidates(user: SessionUser, studentId: string, sourceScheduleId: string, leaveDate: Date) {
    if (user.role !== Role.SUPER_ADMIN && user.role !== Role.ADMIN && user.role !== Role.TUTOR) {
      throw failure("Akses kelas pengganti ditolak.", 403);
    }

    const [student, source, settings] = await Promise.all([
      prisma.student.findUnique({ where: { id: studentId }, select: { id: true, level: true } }),
      prisma.schedule.findUnique({
        where: { id: sourceScheduleId },
        include: { students: { select: { studentId: true } } },
      }),
      prisma.setting.findUnique({ where: { id: "default" }, select: { roomCapacity: true } }),
    ]);
    if (!student || !source) throw failure("Murid atau jadwal izin tidak ditemukan.", 404);
    if (!source.students.some(item => item.studentId === studentId)) {
      throw failure("Murid tidak terdaftar pada jadwal yang ditinggalkan.", 400);
    }
    if (user.role === Role.TUTOR && source.tutorId !== user.tutorId) {
      throw failure("Tentor hanya dapat mengelola jadwal yang ditugaskan kepadanya.", 403);
    }
    const day = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][leaveDate.getUTCDay()];
    if (source.day !== day) throw failure("Tanggal izin harus sesuai dengan hari jadwal yang ditinggalkan.", 400);
    if (!settings) throw failure("Pengaturan kapasitas kelas belum tersedia.", 503);

    const monday = mondayOf(leaveDate);
    const nextMonday = new Date(monday);
    nextMonday.setUTCDate(nextMonday.getUTCDate() + 7);
    const schedules = await prisma.schedule.findMany({
      where: { id: { not: sourceScheduleId }, level: student.level },
      include: {
        students: { select: { studentId: true } },
        makeUps: {
          where: {
            date: { gte: monday, lt: nextMonday },
            status: { in: ["scheduled", "attended"] },
          },
          select: { date: true },
        },
      },
      orderBy: [{ day: "asc" }, { start: "asc" }],
    });

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return schedules.flatMap(schedule => {
      const dayIndex = dayIndexes[schedule.day];
      if (!dayIndex) return [];
      const date = new Date(monday);
      date.setUTCDate(date.getUTCDate() + dayIndex - 1);
      if (date <= leaveDate || date < today) return [];
      const occupied = schedule.students.length + schedule.makeUps.filter(item => item.date.getTime() === date.getTime()).length;
      if (occupied >= settings.roomCapacity) return [];
      return [{
        scheduleId: schedule.id,
        title: schedule.title,
        day: schedule.day,
        start: schedule.start,
        date: date.toISOString().slice(0, 10),
        occupied,
        capacity: settings.roomCapacity,
      }];
    });
  },
};
