import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { reportService } from "@/services/reportService";

const prepareSchema = z.object({
  studentId: z.string().trim().min(1).max(100),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
}).strict();

const sentSchema = z.object({ deliveryId: z.string().trim().min(1).max(100) }).strict();

export const reportController = {
  list(user: SessionUser) {
    return reportService.list(user);
  },

  async prepare(user: SessionUser, input: unknown) {
    const parsed = prepareSchema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Murid atau periode laporan tidak valid."), { status: 400 });
    return reportService.prepare(user, parsed.data.studentId, parsed.data.period);
  },

  async markSent(user: SessionUser, input: unknown) {
    const parsed = sentSchema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("ID riwayat laporan tidak valid."), { status: 400 });
    return reportService.markSent(user, parsed.data.deliveryId);
  },
};
