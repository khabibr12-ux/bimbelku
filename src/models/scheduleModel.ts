import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const scheduleModel = {
  list(scope: { tutorId?: string; studentId?: string } = {}) {
    const where: Prisma.ScheduleWhereInput = {};
    if (scope.tutorId) where.tutorId = scope.tutorId;
    if (scope.studentId) where.students = { some: { studentId: scope.studentId } };
    return prisma.schedule.findMany({
      where,
      include: {
        tutor: true,
        students: { include: { student: true } },
        makeUps: {
          where: { status: "scheduled" },
          include: { student: true },
        },
      },
      orderBy: [{ day: "asc" }, { start: "asc" }],
    });
  },
};
