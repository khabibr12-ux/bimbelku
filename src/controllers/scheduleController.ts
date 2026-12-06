import { SchoolLevel } from "@prisma/client";
import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { scheduleService } from "@/services/scheduleService";

const schema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(2).max(100),
  level: z.enum(["SD", "SMP"]),
  grades: z.array(z.string().regex(/^(?:\*|[4-9])$/)).min(1).max(6),
  program: z.enum(["Reguler", "Intensif"]),
  intensiveMonths: z.array(z.coerce.number().int().min(1).max(4)).max(4).optional().default([]),
  day: z.enum(["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]),
  start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  room: z.string().regex(/^\d{1,2}$/),
  tutorId: z.string().trim().min(1).max(100),
  studentIds: z.array(z.string().trim().min(1).max(100)).max(100).optional().default([]),
}).strict();

export const scheduleController = {
  async save(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data jadwal tidak valid."), { status: 400 });
    return scheduleService.save(user, {
      ...parsed.data,
      level: parsed.data.level === "SMP" ? SchoolLevel.SMP : SchoolLevel.SD,
    });
  },
};
