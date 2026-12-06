import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const reportDeliveryModel = {
  list(user: SessionUser) {
    const where: Prisma.ReportDeliveryWhereInput = {};
    if (user.role === Role.STUDENT) where.studentId = user.studentId ?? "__unlinked__";
    if (user.role === Role.TUTOR) {
      where.student = {
        schedules: { some: { schedule: { tutorId: user.tutorId ?? "__unlinked__" } } },
      };
    }
    return prisma.reportDelivery.findMany({
      where,
      include: { student: true },
      orderBy: [{ period: "desc" }, { preparedAt: "desc" }],
    });
  },
};
