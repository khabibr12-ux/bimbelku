import { randomUUID } from "node:crypto";
import { InvoiceStatus, Prisma, Role, SchoolLevel, StudentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function intensiveEligible(level: SchoolLevel, grade: string) {
  return (level === SchoolLevel.SD && Number(grade) === 6) ||
    (level === SchoolLevel.SMP && Number(grade) === 9);
}

export const scheduleEnrollmentService = {
  async enroll(user: SessionUser, scheduleId: string) {
    if (user.role !== Role.STUDENT || !user.studentId) {
      throw failure("Fitur ini hanya tersedia untuk akun murid terhubung.", 403);
    }
    const studentId = user.studentId;

    return prisma.$transaction(async tx => {
      const [student, schedule, settings] = await Promise.all([
        tx.student.findUnique({ where: { id: studentId } }),
        tx.schedule.findUnique({ where: { id: scheduleId }, include: { students: true } }),
        tx.setting.findUnique({ where: { id: "default" } }),
      ]);
      if (!student || student.status !== StudentStatus.ACTIVE) {
        throw failure("Akun murid tidak aktif untuk bergabung ke kelas.", 403);
      }
      if (!schedule) throw failure("Jadwal kelas tidak ditemukan.", 404);
      if (!settings) throw failure("Pengaturan jadwal belum tersedia.", 503);
      const gradeMatch = schedule.grades.includes("*") || schedule.grades.includes(student.grade);
      if (schedule.level !== student.level || !gradeMatch) {
        throw failure("Jadwal ini tidak sesuai dengan jenjang dan kelas sekolah Anda.", 403);
      }
      if (schedule.students.some(enrollment => enrollment.studentId === student.id)) {
        throw failure("Anda sudah terdaftar pada kelas ini.", 409);
      }
      const weeklyLimit = student.level === SchoolLevel.SD ? settings.sdWeeklyFreq : settings.smpWeeklyFreq;
      const enrolledSchedules = await tx.scheduleStudent.count({
        where: { studentId: student.id, schedule: { frequency: "Mingguan" } },
      });
      if (enrolledSchedules >= weeklyLimit) {
        throw failure(`Target ${weeklyLimit} jadwal per minggu untuk jenjang Anda sudah tercapai.`, 409);
      }
      if (schedule.students.length >= settings.roomCapacity) {
        throw failure("Kuota kelas sudah penuh. Silakan pilih jadwal lain.", 409);
      }
      if (schedule.program === "Intensif" && !intensiveEligible(student.level, student.grade)) {
        throw failure("Program intensif hanya tersedia untuk kelas 6 SD atau kelas 9 SMP.", 403);
      }

      await tx.scheduleStudent.create({ data: { scheduleId: schedule.id, studentId: student.id } });
      if (schedule.program === "Intensif") {
        await tx.student.update({ where: { id: student.id }, data: { intensiveEnrolled: true } });
        const yearText = settings.schoolYear.split("/")[1];
        const year = /^\d{4}$/.test(yearText) ? yearText : String(new Date().getFullYear());
        const months = schedule.intensiveMonths.length ? schedule.intensiveMonths : [1, 2, 3, 4];
        for (const month of months) {
          if (month < 1 || month > 4) continue;
          const period = `${year}-${String(month).padStart(2, "0")}`;
          const existing = await tx.invoice.findFirst({
            where: { studentId: student.id, period, intensive: 150_000 },
            select: { id: true },
          });
          if (!existing) {
            await tx.invoice.create({
              data: {
                id: `INV-${period.replace("-", "")}-I-${student.id.replace(/[^a-zA-Z0-9]/g, "").slice(-8)}-${randomUUID().slice(0, 4)}`,
                studentId: student.id,
                period,
                tuition: 0,
                discount: 0,
                intensive: 150_000,
                registration: 0,
                dueDate: new Date(`${period}-10T00:00:00.000Z`),
                paid: 0,
                status: InvoiceStatus.UNPAID,
              },
            });
          }
        }
      }
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Murid bergabung ke jadwal",
          details: `${student.name} · ${schedule.title}`,
        },
      });
      return {
        ...schedule,
        students: [...schedule.students, { scheduleId: schedule.id, studentId: student.id }],
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 20_000 });
  },
};
