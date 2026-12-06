import { z } from "zod";
import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { settingModel } from "@/models/settingModel";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  registrationFee: z.coerce.number().int().min(0).max(100_000_000),
  intensiveBilling: z.literal("monthly"),
  schoolYear: z.string().trim().regex(/^\d{4}\/\d{4}$/),
  operatingDays: z.array(z.enum(["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"])).min(1).max(7),
  openingTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  closingTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  contactPhone: z.string().trim().max(24).optional().default(""),
  contactEmail: z.union([z.literal(""), z.string().trim().email().max(254)]).optional().default(""),
  sessionMinutes: z.coerce.number().int().min(30).max(240).multipleOf(30),
  roomCount: z.coerce.number().int().min(1).max(20),
  roomCapacity: z.coerce.number().int().min(1).max(48),
  sdTuition: z.coerce.number().int().min(1).max(100_000_000),
  smpTuition: z.coerce.number().int().min(1).max(100_000_000),
  sdWeeklyFreq: z.coerce.number().int().min(1).max(7),
  smpWeeklyFreq: z.coerce.number().int().min(1).max(7),
  sdTutorRate: z.coerce.number().int().min(1).max(100_000_000),
  smpTutorRate: z.coerce.number().int().min(1).max(100_000_000),
}).strict();

export const settingController = {
  async read(user: SessionUser) {
    if (user.role !== Role.SUPER_ADMIN) {
      throw Object.assign(new Error("Hanya Super Admin yang dapat melihat pengaturan sistem."), { status: 403 });
    }
    return settingModel.get();
  },

  async update(user: SessionUser, input: unknown) {
    if (user.role !== Role.SUPER_ADMIN) {
      throw Object.assign(new Error("Hanya Super Admin yang dapat mengubah pengaturan sistem."), { status: 403 });
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Nilai pengaturan tidak valid."), { status: 400 });
    const data = parsed.data;
    if (data.openingTime >= data.closingTime) {
      throw Object.assign(new Error("Jam tutup harus lebih akhir daripada jam mulai."), { status: 400 });
    }

    return prisma.$transaction(async tx => {
      const setting = await tx.setting.upsert({
        where: { id: "default" },
        update: { ...data, contactPhone: data.contactPhone || null, contactEmail: data.contactEmail || null },
        create: { id: "default", ...data, contactPhone: data.contactPhone || null, contactEmail: data.contactEmail || null },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.username,
          action: "Pengaturan sistem diperbarui",
          details: "Tarif, jam operasional, kapasitas, atau frekuensi belajar diperbarui.",
        },
      });
      return setting;
    });
  },
};
