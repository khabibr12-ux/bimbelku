import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { SchoolLevel } from "@prisma/client";

export const tutorModel = {
  list() {
    return prisma.tutor.findMany({
      include: {
        schedules: true,
        user: { select: { id: true, username: true, role: true, status: true } },
      },
      orderBy: { name: "asc" },
    });
  },
  findOwned(tutorId: string) {
    return prisma.tutor.findUnique({ where: { id: tutorId }, include: { schedules: { include: { students: true } } } });
  },
  create(data: { name: string; level: SchoolLevel; phone: string; competency: string; isSubstitute: boolean }) {
    return prisma.tutor.create({
      data: { id: `T-${randomUUID().slice(0, 8).toUpperCase()}`, ...data },
    });
  },
};
