import { prisma } from "@/lib/prisma";

export const invoiceModel = {
  list(studentId?: string) {
    return prisma.invoice.findMany({
      where: studentId ? { studentId } : undefined,
      include: {
        student: true,
        payments: {
          select: {
            invoiceId: true,
            paymentId: true,
            amount: true,
            payment: {
              select: {
                id: true,
                amount: true,
                method: true,
                date: true,
                status: true,
                proofName: true,
                verifiedAt: true,
              },
            },
          },
        },
      },
      orderBy: [{ period: "desc" }, { dueDate: "desc" }],
    });
  },
};
