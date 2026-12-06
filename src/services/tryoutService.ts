import { randomUUID } from "node:crypto";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

type TryoutInput = {
  studentId: string;
  period: string;
  subject: string;
  score: number;
  note: string;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export const tryoutService = {
  async record(user: SessionUser, input: TryoutInput) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN && user.role !== Role.TUTOR) {
      throw failure("Akses pencatatan nilai ditolak.", 403);
    }

    return prisma.$transaction(async tx => {
      const student = await tx.student.findUnique({ where: { id: input.studentId } });
      if (!student) throw failure("Murid tidak ditemukan.", 404);
      if (user.role === Role.TUTOR) {
        const assigned = await tx.scheduleStudent.findFirst({
          where: { studentId: student.id, schedule: { tutorId: user.tutorId ?? "__unlinked__" } },
          select: { studentId: true },
        });
        if (!assigned) throw failure("Tentor hanya dapat menilai murid pada jadwal yang ditugaskan kepadanya.", 403);
      }

      const record = await tx.tryout.create({
        data: {
          id: `TRY-${randomUUID()}`,
          studentId: student.id,
          period: input.period,
          subject: input.subject,
          score: input.score,
          note: input.note || null,
        },
      });
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Nilai tryout dicatat",
          details: `${student.name} · ${input.period} · ${input.subject} · ${input.score}`,
        },
      });
      return record;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },
};
