import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { financeService } from "@/services/financeService";

const transactionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(300),
  amount: z.coerce.number().int().positive().safe(),
  proofName: z.string().trim().max(255).optional().default(""),
}).strict();

const payrollSchema = z.object({
  tutorId: z.string().trim().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.coerce.number().int().positive().safe(),
}).strict();

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function parseDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw badRequest("Tanggal transaksi tidak valid.");
  return date;
}

export const financeController = {
  async recordExpense(user: SessionUser, input: unknown) {
    const parsed = transactionSchema.safeParse(input);
    if (!parsed.success) throw badRequest("Data pengeluaran tidak valid.");
    return financeService.recordExpense(user, {
      ...parsed.data,
      date: parseDate(parsed.data.date),
    });
  },

  async recordIncome(user: SessionUser, input: unknown) {
    const parsed = transactionSchema.safeParse(input);
    if (!parsed.success) throw badRequest("Data pemasukan tidak valid.");
    return financeService.recordIncome(user, {
      ...parsed.data,
      date: parseDate(parsed.data.date),
    });
  },

  async payTutor(user: SessionUser, input: unknown) {
    const parsed = payrollSchema.safeParse(input);
    if (!parsed.success) throw badRequest("Data pembayaran honor tidak valid.");
    return financeService.payTutor(
      user,
      parsed.data.tutorId,
      parseDate(parsed.data.date),
      parsed.data.amount,
    );
  },
};
