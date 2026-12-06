import { prisma } from "@/lib/prisma";

export const parentPortalModel = {
  family(familyId: string) {
    return prisma.family.findUnique({
      where: { id: familyId },
      include: {
        students: {
          orderBy: { name: "asc" },
          include: {
            schedules: { include: { schedule: { include: { tutor: true } } } },
            attendance: { include: { schedule: true }, orderBy: { date: "desc" } },
            makeUpClasses: { include: { schedule: true }, orderBy: { date: "desc" } },
            invoices: {
              include: {
                payments: {
                  select: {
                    invoiceId: true,
                    paymentId: true,
                    amount: true,
                    payment: {
                      select: {
                        id: true,
                        amount: true,
                        date: true,
                        method: true,
                        status: true,
                      },
                    },
                  },
                },
              },
              orderBy: { period: "desc" },
            },
            tryouts: { orderBy: [{ period: "desc" }, { subject: "asc" }] },
            reportDeliveries: { orderBy: { period: "desc" } },
          },
        },
      },
    });
  },

  scheduleHistory(familyId: string) {
    return prisma.scheduleHistory.findMany({
      where: {
        schedule: {
          students: { some: { student: { familyId } } },
        },
      },
      include: { schedule: true },
      orderBy: { at: "desc" },
      take: 20,
    });
  },

  announcements() {
    const now = new Date();
    return prisma.announcement.findMany({
      where: {
        published: true,
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  },

  contactSettings() {
    return prisma.setting.findUnique({
      where: { id: "default" },
      select: { contactPhone: true, contactEmail: true },
    });
  },
};
