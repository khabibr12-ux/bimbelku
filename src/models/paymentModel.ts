import { prisma } from "@/lib/prisma";

export const paymentModel = {
  list() {
    return prisma.payment.findMany({
      select: {
        id: true,
        amount: true,
        method: true,
        date: true,
        status: true,
        note: true,
        proofName: true,
        verifiedAt: true,
        rejectedAt: true,
        rejectionReason: true,
        allocations: {
          select: {
            invoiceId: true,
            amount: true,
            invoice: { select: { period: true, student: { select: { name: true } } } },
          },
        },
      },
      orderBy: { date: "desc" },
    });
  },
};
