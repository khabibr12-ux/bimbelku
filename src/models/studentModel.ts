import { prisma } from "@/lib/prisma";

export const studentModel = {
  list() {
    return prisma.student.findMany({ include: { family: true }, orderBy: { name: "asc" } });
  },
  findOwned(studentId: string) {
    return prisma.student.findUnique({ where: { id: studentId }, include: { family: true } });
  },
};
