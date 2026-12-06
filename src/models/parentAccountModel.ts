import { prisma } from "@/lib/prisma";

export const parentAccountModel = {
  listFamilies() {
    return prisma.family.findMany({
      include: {
        students: {
          select: { id: true, name: true, level: true, grade: true, status: true },
          orderBy: { name: "asc" },
        },
        user: { select: { id: true, username: true, role: true, status: true } },
      },
      orderBy: { name: "asc" },
    });
  },
};
