import { randomUUID } from "node:crypto";
import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { announcementModel } from "@/models/announcementModel";

type AnnouncementInput = {
  id?: string;
  title: string;
  body: string;
  published: boolean;
  expiresAt: Date | null;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function assertCanManage(user: SessionUser) {
  if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
    throw failure("Hanya Admin yang dapat mengelola pengumuman.", 403);
  }
}

export const announcementService = {
  async list(user: SessionUser) {
    assertCanManage(user);
    return announcementModel.list();
  },

  async save(user: SessionUser, input: AnnouncementInput) {
    assertCanManage(user);
    return prisma.$transaction(async tx => {
      const data = {
        title: input.title,
        body: input.body,
        published: input.published,
        expiresAt: input.expiresAt,
      };
      const announcement = input.id
        ? await tx.announcement.update({ where: { id: input.id }, data })
        : await tx.announcement.create({
            data: { ...data, createdBy: user.username },
          });
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: input.id ? "Pengumuman diperbarui" : "Pengumuman dibuat",
          details: announcement.title,
        },
      });
      return announcement;
    });
  },
};
