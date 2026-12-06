import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const attendanceModel = {
  list(scope: { tutorId?: string; studentId?: string } = {}) {
    const where: Prisma.AttendanceWhereInput = {};
    if (scope.tutorId) where.schedule = { tutorId: scope.tutorId };
    if (scope.studentId) where.studentId = scope.studentId;
    return prisma.attendance.findMany({
      where,
      include: { student: true, schedule: { include: { tutor: true } } },
      orderBy: { date: "desc" },
    });
  },
};
