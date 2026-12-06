import { randomUUID } from "node:crypto";
import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { reportDeliveryModel } from "@/models/reportDeliveryModel";

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export const reportService = {
  list(user: SessionUser) {
    if (user.role !== Role.SUPER_ADMIN && user.role !== Role.ADMIN &&
        user.role !== Role.TUTOR && user.role !== Role.STUDENT) {
      throw failure("Akses laporan ditolak.", 403);
    }
    return reportDeliveryModel.list(user);
  },

  async prepare(user: SessionUser, studentId: string, period: string) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN && user.role !== Role.TUTOR) {
      throw failure("Hanya admin atau tentor yang dapat menyiapkan laporan.", 403);
    }
    return prisma.$transaction(async tx => {
      const student = await tx.student.findUnique({ where: { id: studentId } });
      if (!student) throw failure("Murid tidak ditemukan.", 404);
      if (user.role === Role.TUTOR) {
        const assigned = await tx.scheduleStudent.findFirst({
          where: { studentId, schedule: { tutorId: user.tutorId ?? "__unlinked__" } },
          select: { studentId: true },
        });
        if (!assigned) throw failure("Tentor hanya dapat menyiapkan laporan murid pada jadwal yang ditugaskan.", 403);
      }
      const existing = await tx.reportDelivery.findFirst({ where: { studentId, period } });
      const delivery = existing
        ? await tx.reportDelivery.update({
            where: { id: existing.id },
            data: { status: existing.status === "sent" ? "sent" : "prepared", preparedAt: new Date() },
          })
        : await tx.reportDelivery.create({
            data: {
              id: `RPT-${randomUUID().slice(0, 12).toUpperCase()}`,
              studentId,
              period,
              channel: "manual",
              status: "prepared",
              preparedAt: new Date(),
            },
          });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.username,
          action: "Laporan perkembangan disiapkan",
          details: `${student.name} · ${period}`,
        },
      });
      return delivery;
    });
  },

  async markSent(user: SessionUser, deliveryId: string) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw failure("Hanya admin yang dapat menandai laporan telah dikirim.", 403);
    }
    return prisma.$transaction(async tx => {
      const delivery = await tx.reportDelivery.findUnique({
        where: { id: deliveryId },
        include: { student: true },
      });
      if (!delivery) throw failure("Riwayat laporan tidak ditemukan.", 404);
      const updated = await tx.reportDelivery.update({
        where: { id: deliveryId },
        data: { status: "sent", sentAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.username,
          action: "Laporan ditandai terkirim",
          details: `${delivery.student.name} · ${delivery.period}`,
        },
      });
      return updated;
    });
  },
};
