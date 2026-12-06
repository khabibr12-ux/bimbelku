import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const tryoutModel = {
  list(scope: { tutorId?: string; studentId?: string } = {}) {
    const where: Prisma.TryoutWhereInput = {};
    if (scope.studentId) where.studentId = scope.studentId;
    if (scope.tutorId) where.student = { schedules: { some: { schedule: { tutorId: scope.tutorId } } } };
    return prisma.tryout.findMany({
      where,
      include: { student: true },
      orderBy: [{ period: "desc" }, { subject: "asc" }],
    });
  },
};
