import { randomUUID } from "node:crypto";
import { Prisma, Role, SchoolLevel } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

type TransactionInput = {
  date: Date;
  category: string;
  description: string;
  amount: number;
  proofName?: string;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function assertFinanceRole(user: SessionUser) {
  if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
    throw failure("Akses keuangan ditolak.", 403);
  }
}

export const financeService = {
  async recordExpense(user: SessionUser, input: TransactionInput) {
    assertFinanceRole(user);
    return prisma.$transaction(async tx => {
      const id = `EXP-${randomUUID().slice(0, 12).toUpperCase()}`;
      const expense = await tx.expense.create({
        data: { id, ...input, status: "paid" },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.username,
          action: "Pengeluaran dicatat",
          details: `${input.category} · ${input.amount}`,
        },
      });
      return expense;
    });
  },

  async recordIncome(user: SessionUser, input: TransactionInput) {
    assertFinanceRole(user);
    return prisma.$transaction(async tx => {
      const income = await tx.otherIncome.create({
        data: { id: `INC-${randomUUID().slice(0, 12).toUpperCase()}`, ...input },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.username,
          action: "Pemasukan lain dicatat",
          details: `${input.category} · ${input.amount}`,
        },
      });
      return income;
    });
  },

  async payTutor(user: SessionUser, tutorId: string, date: Date, amount: number) {
    assertFinanceRole(user);
    return prisma.$transaction(async tx => {
      const tutor = await tx.tutor.findUnique({ where: { id: tutorId } });
      if (!tutor) throw failure("Tentor tidak ditemukan.", 404);
      const settings = await tx.setting.findUnique({ where: { id: "default" } });
      if (!settings) throw failure("Tarif honor belum diatur.", 503);
      const rate = tutor.level === SchoolLevel.SD ? settings.sdTutorRate : settings.smpTutorRate;
      const sessions = await tx.tutorSession.count({ where: { tutorId, status: "completed" } });
      const paid = await tx.payrollPayment.aggregate({
        where: { tutorId, status: "paid" },
        _sum: { amount: true },
      });
      const due = Math.max(0, sessions * rate - (paid._sum.amount ?? 0));
      if (amount > due) throw failure("Nominal melebihi sisa honor tentor.", 400);
      if (amount <= 0 || due <= 0) throw failure("Tidak ada honor yang perlu dibayar untuk tentor ini.", 409);

      const id = `PAYROLL-${randomUUID().slice(0, 12).toUpperCase()}`;
      const payroll = await tx.payrollPayment.create({
        data: {
          id,
          tutorId,
          period: date.toISOString().slice(0, 7),
          sessions,
          amount,
          date,
          status: "paid",
        },
      });
      await tx.expense.create({
        data: {
          id: `EXP-${randomUUID().slice(0, 12).toUpperCase()}`,
          payrollPaymentId: id,
          date,
          category: "Honor tentor",
          description: `Pembayaran honor ${tutor.name}`,
          amount,
          status: "paid",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.username,
          action: "Pembayaran honor dicatat",
          details: `${tutor.name} · ${amount} · ${sessions} sesi`,
        },
      });
      return payroll;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },
};
