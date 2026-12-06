import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { attendanceModel } from "@/models/attendanceModel";
import { tryoutModel } from "@/models/tryoutModel";
import { auditModel } from "@/models/auditModel";

export const featureModel = {
  studentRoster() {
    return prisma.student.findMany({
      select: {
        id: true,
        name: true,
        parent: true,
        phone: true,
        family: { select: { name: true } },
        level: true,
        grade: true,
        program: true,
        status: true,
        joined: true,
        registrationPaid: true,
        shirtDelivered: true,
        moduleDelivered: true,
        intensiveEnrolled: true,
        user: { select: { username: true } },
      },
      orderBy: { name: "asc" },
    });
  },

  students(scope: { studentId?: string; tutorId?: string } = {}) {
    const where: Prisma.StudentWhereInput = {};
    if (scope.studentId) where.id = scope.studentId;
    if (scope.tutorId) where.schedules = { some: { schedule: { tutorId: scope.tutorId } } };
    return prisma.student.findMany({
      where,
      include: {
        family: true,
        schedules: { include: { schedule: true } },
        user: { select: { username: true } },
      },
      orderBy: { name: "asc" },
    });
  },

  tutors(tutorId?: string) {
    return prisma.tutor.findMany({
      where: tutorId ? { id: tutorId } : undefined,
      include: {
        schedules: true,
        payrolls: { where: { status: "paid" } },
        tutorSessions: { where: { status: "completed" }, select: { id: true } },
      },
      orderBy: { name: "asc" },
    });
  },

  schedules(scope: { tutorId?: string; studentId?: string } = {}) {
    const where: Prisma.ScheduleWhereInput = {};
    if (scope.tutorId) where.tutorId = scope.tutorId;
    if (scope.studentId) where.students = { some: { studentId: scope.studentId } };
    return prisma.schedule.findMany({
      where,
      include: { tutor: true, students: { include: { student: true } } },
      orderBy: [{ day: "asc" }, { start: "asc" }],
    });
  },

  invoices(studentId?: string) {
    return prisma.invoice.findMany({
      where: studentId ? { studentId } : undefined,
      include: { student: true },
      orderBy: [{ period: "desc" }, { dueDate: "desc" }],
    });
  },

  payments(studentId?: string) {
    return prisma.payment.findMany({
      where: studentId ? { allocations: { some: { invoice: { studentId } } } } : undefined,
      select: {
        id: true,
        amount: true,
        method: true,
        date: true,
        status: true,
        proofName: true,
        proofMimeType: true,
        verifiedAt: true,
        rejectedAt: true,
        rejectionReason: true,
        allocations: {
          where: studentId ? { invoice: { studentId } } : undefined,
          select: {
            invoiceId: true,
            amount: true,
            invoice: { select: { id: true, period: true, student: { select: { name: true } } } },
          },
        },
      },
      orderBy: { date: "desc" },
    });
  },

  pendingRegistrationPayments() {
    const registrationReview = {
      invoice: {
        registration: { gt: 0 },
        student: { status: "CANDIDATE" as const },
      },
    };
    return prisma.payment.findMany({
      where: {
        status: "PENDING",
        allocations: { some: registrationReview },
      },
      select: {
        id: true,
        amount: true,
        date: true,
        proofName: true,
        proofMimeType: true,
        allocations: {
          where: registrationReview,
          select: {
            amount: true,
            invoice: {
              select: {
                period: true,
                student: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { date: "asc" },
    });
  },

  attendance(scope: { tutorId?: string; studentId?: string } = {}) {
    return attendanceModel.list(scope);
  },

  tryouts(scope: { tutorId?: string; studentId?: string } = {}) {
    return tryoutModel.list(scope);
  },

  reportDeliveries(scope: { tutorId?: string; studentId?: string } = {}) {
    const where: Prisma.ReportDeliveryWhereInput = {};
    if (scope.studentId) where.studentId = scope.studentId;
    if (scope.tutorId) where.student = { schedules: { some: { schedule: { tutorId: scope.tutorId } } } };
    return prisma.reportDelivery.findMany({
      where,
      include: { student: true },
      orderBy: [{ period: "desc" }, { preparedAt: "desc" }],
    });
  },

  makeUpClasses(studentId: string) {
    return prisma.makeUpClass.findMany({
      where: { studentId },
      include: { schedule: { include: { tutor: true } } },
      orderBy: { date: "asc" },
    });
  },

  announcements() {
    const now = new Date();
    return prisma.announcement.findMany({
      where: { published: true, OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
      orderBy: { createdAt: "desc" },
    });
  },

  finance() {
    return Promise.all([
      prisma.payment.findMany({
        where: { status: "VERIFIED" },
        select: { id: true, amount: true, date: true, method: true, status: true },
        orderBy: { date: "desc" },
      }),
      prisma.expense.findMany({ orderBy: { date: "desc" } }),
      prisma.otherIncome.findMany({ orderBy: { date: "desc" } }),
    ]);
  },

  settings() {
    return prisma.setting.findUnique({ where: { id: "default" } });
  },

  auditLogs() {
    return auditModel.recent();
  },
};
