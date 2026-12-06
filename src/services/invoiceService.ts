import { randomUUID } from "node:crypto";
import { InvoiceStatus, Prisma, Role, SchoolLevel, StudentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

type InvoiceKind = "monthly" | "registration" | "intensive";

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function intensiveEligible(level: SchoolLevel, grade: string) {
  return (level === SchoolLevel.SD && Number(grade) === 6) ||
    (level === SchoolLevel.SMP && Number(grade) === 9);
}

export const invoiceService = {
  async create(user: SessionUser, studentId: string, period: string, kind: InvoiceKind) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw failure("Hanya admin yang dapat membuat tagihan.", 403);
    }

    return prisma.$transaction(async tx => {
      const student = await tx.student.findUnique({ where: { id: studentId } });
      if (!student || student.status === StudentStatus.GRADUATED) {
        throw failure("Murid tidak ditemukan atau sudah lulus.", 404);
      }
      const settings = await tx.setting.findUnique({ where: { id: "default" } });
      if (!settings) throw failure("Pengaturan biaya belum tersedia.", 503);

      const [yearText, monthText] = period.split("-");
      const year = Number(yearText);
      const month = Number(monthText);
      const dueDate = kind === "registration"
        ? new Date()
        : new Date(Date.UTC(year, month - 1, 10));
      const existing = await tx.invoice.findMany({ where: { studentId, period } });
      let tuition = 0;
      let discount = 0;
      let intensive = 0;
      let registration = 0;

      if (kind === "monthly") {
        if (existing.some(invoice => invoice.tuition > 0)) {
          throw failure("Tagihan SPP untuk murid dan periode ini sudah ada.", 409);
        }
        tuition = student.level === SchoolLevel.SD ? settings.sdTuition : settings.smpTuition;
        const familyStudents = await tx.student.findMany({
          where: {
            familyId: student.familyId,
            status: { not: StudentStatus.GRADUATED },
          },
          select: { id: true, joined: true },
          orderBy: [{ joined: "asc" }, { id: "desc" }],
        });
        if (familyStudents.findIndex(item => item.id === student.id) > 0) {
          discount = Math.round(tuition * 0.1);
        }
        if (student.intensiveEnrolled && intensiveEligible(student.level, student.grade) &&
            month >= 1 && month <= 4 && !existing.some(invoice => invoice.intensive > 0)) {
          intensive = 150_000;
        }
      } else if (kind === "registration") {
        if (student.registrationPaid || existing.some(invoice => invoice.registration > 0)) {
          throw failure("Biaya pendaftaran murid ini sudah pernah ditagihkan.", 409);
        }
        registration = settings.registrationFee;
        const familyStudents = await tx.student.findMany({
          where: {
            familyId: student.familyId,
            id: { not: student.id },
            status: { not: StudentStatus.GRADUATED },
          },
          select: { id: true },
        });
        if (familyStudents.length) discount = Math.round(registration * 0.1);
      } else {
        if (!student.intensiveEnrolled || !intensiveEligible(student.level, student.grade) || month < 1 || month > 4) {
          throw failure("Intensif hanya untuk murid kelas 6 SD atau kelas 9 SMP yang terdaftar pada Januari–April.", 400);
        }
        if (existing.some(invoice => invoice.intensive > 0)) {
          throw failure("Tagihan intensif sudah ada untuk periode ini.", 409);
        }
        intensive = 150_000;
      }

      const invoice = await tx.invoice.create({
        data: {
          id: `INV-${period.replace("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`,
          studentId,
          period,
          tuition,
          discount,
          intensive,
          registration,
          dueDate,
          paid: 0,
          status: InvoiceStatus.UNPAID,
        },
      });
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Tagihan dibuat",
          details: `${student.name} · ${period} · ${invoice.tuition - invoice.discount + invoice.intensive + invoice.registration}`,
        },
      });
      return invoice;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },
};
