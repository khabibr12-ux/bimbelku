import { prisma } from "@/lib/prisma";

export const announcementModel = {
  list() {
    return prisma.announcement.findMany({ orderBy: { createdAt: "desc" } });
  },

  create(data: { title: string; body: string; published: boolean; expiresAt: Date | null; createdBy: string }) {
    return prisma.announcement.create({ data });
  },

  update(id: string, data: { title: string; body: string; published: boolean; expiresAt: Date | null }) {
    return prisma.announcement.update({ where: { id }, data });
  },
};
