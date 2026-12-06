import { prisma } from "@/lib/prisma";

export const auditModel = {
  recent(limit = 100) {
    return prisma.auditLog.findMany({ orderBy: { at: "desc" }, take: limit });
  },
};
