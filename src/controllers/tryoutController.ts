import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { tryoutService } from "@/services/tryoutService";

const schema = z.object({
  studentId: z.string().trim().min(1).max(100),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  subject: z.string().trim().min(2).max(100),
  score: z.coerce.number().int().min(0).max(100),
  note: z.string().trim().max(500).optional().default(""),
}).strict();

export const tryoutController = {
  async record(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data penilaian tidak valid."), { status: 400 });
    return tryoutService.record(user, parsed.data);
  },
};
