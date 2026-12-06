import { randomUUID } from "node:crypto";
import { InvoiceStatus, Prisma, Role, SchoolLevel, StudentStatus } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

type ScheduleInput = {
  id?: string;
  title: string;
  level: SchoolLevel;
  grades: string[];
  program: "Reguler" | "Intensif";
  intensiveMonths: number[];
  day: string;
  start: string;
  room: string;
  tutorId: string;
  studentIds: string[];
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function minutes(time: string) {
  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + mins;
}

function eligible(level: SchoolLevel, grade: string) {
  return (level === SchoolLevel.SD && Number(grade) === 6) ||
    (level === SchoolLevel.SMP && Number(grade) === 9);
}

function buildSnapshot(input: ScheduleInput & { end: string }) {
  return {
    title: input.title,
    level: input.level,
    grades: input.grades,
    program: input.program,
    intensiveMonths: input.intensiveMonths,
    day: input.day,
    start: input.start,
    end: input.end,
    room: input.room.startsWith("Ruang ") ? input.room : `Ruang ${input.room}`,
    tutorId: input.tutorId,
    studentIds: input.studentIds,
  } satisfies Prisma.InputJsonObject;
}

export const scheduleService = {
  async save(user: SessionUser, input: ScheduleInput) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw failure("Hanya admin yang dapat mengelola jadwal.", 403);
    }
    return prisma.$transaction(async tx => {
      const settings = await tx.setting.findUnique({ where: { id: "default" } });
      if (!settings) throw failure("Pengaturan jadwal belum tersedia.", 503);
      if (!settings.operatingDays.includes(input.day)) throw failure("Hari yang dipilih bukan hari operasional.", 400);
      if (!/^\d+$/.test(input.room) || Number(input.room) < 1 || Number(input.room) > settings.roomCount) {
        throw failure("Ruang yang dipilih tidak tersedia.", 400);
      }
      if (input.start < settings.openingTime || minutes(input.start) + settings.sessionMinutes > minutes(settings.closingTime)) {
        throw failure(`Jadwal harus berada pada jam operasional ${settings.openingTime}–${settings.closingTime}.`, 400);
      }
      if (!input.grades.length || input.grades.some(grade =>
        grade !== "*" && (!/^\d+$/.test(grade) || Number(grade) < (input.level === SchoolLevel.SD ? 4 : 7) ||
          Number(grade) > (input.level === SchoolLevel.SD ? 6 : 9)),
      )) {
        throw failure("Pilih kelas yang valid untuk jenjang jadwal.", 400);
      }
      if (input.program === "Intensif" &&
          (input.grades.length !== 1 || input.grades[0] !== (input.level === SchoolLevel.SD ? "6" : "9"))) {
        throw failure("Program intensif hanya boleh menggunakan kelas 6 SD atau kelas 9 SMP.", 400);
      }
      if (input.program === "Intensif" &&
          (!input.intensiveMonths.length || input.intensiveMonths.some(month => ![1, 2, 3, 4].includes(month)))) {
        throw failure("Pilih bulan pelaksanaan intensif Januari–April.", 400);
      }
      if (input.studentIds.length > settings.roomCapacity) {
        throw failure(`Kapasitas maksimal ${settings.roomCapacity} murid per kelas.`, 400);
      }
      if (new Set(input.studentIds).size !== input.studentIds.length) throw failure("Daftar murid duplikat.", 400);
      const tutor = await tx.tutor.findUnique({ where: { id: input.tutorId } });
      if (!tutor || tutor.level !== input.level) throw failure("Jenjang tentor harus sesuai dengan kelas yang diajar.", 400);
      const students = await tx.student.findMany({ where: { id: { in: input.studentIds } } });
      if (students.length !== input.studentIds.length) throw failure("Satu atau beberapa murid tidak ditemukan.", 404);
      for (const student of students) {
        const validGrade = input.grades.includes("*") || input.grades.includes(student.grade);
        if (student.level !== input.level || !validGrade) {
          throw failure(`Jenjang atau kelas murid ${student.name} tidak sesuai dengan jadwal.`, 400);
        }
        if (input.program === "Intensif" && !eligible(student.level, student.grade)) {
          throw failure("Semua murid kelas intensif harus berasal dari kelas 6 SD atau kelas 9 SMP.", 400);
        }
        const assignedCount = await tx.scheduleStudent.count({
          where: {
            studentId: student.id,
            ...(input.id ? { scheduleId: { not: input.id } } : {}),
            schedule: { frequency: "Mingguan" },
          },
        });
        const weeklyLimit = student.level === SchoolLevel.SD ? settings.sdWeeklyFreq : settings.smpWeeklyFreq;
        if (assignedCount + 1 > weeklyLimit) {
          throw failure(`Frekuensi kelas murid ${student.name} melebihi ${weeklyLimit} sesi per minggu.`, 400);
        }
      }

      const endMinutes = minutes(input.start) + settings.sessionMinutes;
      const end = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
      const conflict = await tx.schedule.findFirst({
        where: {
          id: input.id ? { not: input.id } : undefined,
          day: input.day,
          start: { lt: end },
          end: { gt: input.start },
          OR: [{ room: `Ruang ${input.room}` }, { tutorId: input.tutorId }],
        },
        select: { title: true, room: true },
      });
      if (conflict) throw failure(`Jadwal bentrok dengan ${conflict.title} (${conflict.room}).`, 409);

      const current = input.id ? await tx.schedule.findUnique({
        where: { id: input.id },
        include: { students: true },
      }) : null;
      if (input.id && !current) throw failure("Jadwal yang akan diubah tidak ditemukan.", 404);

      const data = {
        title: input.title,
        level: input.level,
        grades: input.grades,
        program: input.program,
        intensiveMonths: input.program === "Intensif" ? input.intensiveMonths : [],
        day: input.day,
        start: input.start,
        end,
        room: `Ruang ${input.room}`,
        tutorId: input.tutorId,
        frequency: "Mingguan",
      };
      const schedule = current
        ? await tx.schedule.update({ where: { id: current.id }, data })
        : await tx.schedule.create({
            data: { id: `J-${randomUUID().slice(0, 8).toUpperCase()}`, ...data },
          });
      await tx.scheduleStudent.deleteMany({ where: { scheduleId: schedule.id } });
      if (input.studentIds.length) {
        await tx.scheduleStudent.createMany({
          data: input.studentIds.map(studentId => ({ scheduleId: schedule.id, studentId })),
        });
      }

      if (input.program === "Intensif") {
        const eligibleStudentIds = students.filter(student => eligible(student.level, student.grade)).map(student => student.id);
        if (eligibleStudentIds.length) {
          await tx.student.updateMany({
            where: { id: { in: eligibleStudentIds } },
            data: { intensiveEnrolled: true },
          });
          const yearText = settings.schoolYear.split("/")[1];
          const year = /^\d{4}$/.test(yearText) ? yearText : String(new Date().getFullYear());
          for (const studentId of eligibleStudentIds) {
            for (const month of input.intensiveMonths) {
              const period = `${year}-${String(month).padStart(2, "0")}`;
              const existing = await tx.invoice.findFirst({
                where: { studentId, period, intensive: 150_000 },
                select: { id: true },
              });
              if (!existing) {
                await tx.invoice.create({
                  data: {
                    id: `INV-${period.replace("-", "")}-I-${studentId.replace(/[^a-zA-Z0-9]/g, "").slice(-8)}-${randomUUID().slice(0, 4)}`,
                    studentId,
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
        }
      }

      if (current) {
        await tx.scheduleHistory.create({
          data: {
            scheduleId: schedule.id,
            actor: user.username,
            before: buildSnapshot({
              id: current.id,
              title: current.title,
              level: current.level,
              grades: current.grades,
              program: current.program === "Intensif" ? "Intensif" : "Reguler",
              intensiveMonths: current.intensiveMonths,
              day: current.day,
              start: current.start,
              end: current.end,
              room: current.room,
              tutorId: current.tutorId,
              studentIds: current.students.map(item => item.studentId),
            }),
            after: buildSnapshot({ ...input, end }),
          },
        });
      }
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: current ? "Jadwal diubah" : "Jadwal dibuat",
          details: `${schedule.title} · ${schedule.day} ${schedule.start} · ${schedule.room}`,
        },
      });
      return tx.schedule.findUniqueOrThrow({
        where: { id: schedule.id },
        include: { tutor: true, students: { include: { student: true } } },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 25_000 });
  },
};
