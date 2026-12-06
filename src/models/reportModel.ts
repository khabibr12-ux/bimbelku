import { prisma } from "@/lib/prisma";

export const reportModel = {
  finance(period?: string) {
    return prisma.$transaction([
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "VERIFIED", ...(period ? { date: { gte: new Date(`${period}-01`) } } : {}) } }),
      prisma.expense.aggregate({ _sum: { amount: true } }),
      prisma.otherIncome.aggregate({ _sum: { amount: true } }),
    ]);
  },
};
