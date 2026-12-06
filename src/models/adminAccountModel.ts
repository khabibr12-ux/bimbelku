import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const adminAccountModel = {
  list() {
    return prisma.user.findMany({
      where: { role: Role.ADMIN },
      select: { id: true, username: true, status: true, createdAt: true },
      orderBy: { username: "asc" },
    });
  },
};
