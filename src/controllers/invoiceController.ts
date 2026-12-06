import { Role } from "@prisma/client";
import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { invoiceService } from "@/services/invoiceService";

const invoiceSchema = z.object({
  studentId: z.string().trim().min(1).max(100),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  kind: z.enum(["monthly", "registration", "intensive"]),
}).strict();

function invalid(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

export const invoiceController = {
  async create(user: SessionUser, input: unknown) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw Object.assign(new Error("Akses pembuatan tagihan ditolak."), { status: 403 });
    }
    const parsed = invoiceSchema.safeParse(input);
    if (!parsed.success) throw invalid("Data tagihan tidak valid.");
    return invoiceService.create(user, parsed.data.studentId, parsed.data.period, parsed.data.kind);
  },
};
