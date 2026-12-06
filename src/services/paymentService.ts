import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import {
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  Role,
  StudentStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";

type PaymentInput = {
  amount: number;
  invoiceIds: string[];
  method: PaymentMethod;
  date: Date;
  note?: string;
  proofFile?: File;
};

function serviceError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function invoiceTotal(invoice: { tuition: number; discount: number; intensive: number; registration: number }) {
  return Math.max(0, invoice.tuition - invoice.discount + invoice.intensive + invoice.registration);
}

function nextInvoiceStatus(paid: number, total: number): InvoiceStatus {
  if (paid >= total) return InvoiceStatus.PAID;
  return paid > 0 ? InvoiceStatus.PARTIAL : InvoiceStatus.UNPAID;
}

export const paymentService = {
  async create(user: SessionUser, input: PaymentInput) {
    const isStudent = user.role === Role.STUDENT;
    if (isStudent && input.method !== PaymentMethod.TRANSFER) {
      throw serviceError("Akun murid hanya dapat mengajukan pembayaran transfer.", 403);
    }
    if (!isStudent && user.role !== Role.ADMIN) {
      throw serviceError("Hanya Admin yang dapat mencatat pembayaran secara manual.", 403);
    }
    if (input.method === PaymentMethod.TRANSFER && !input.proofFile) {
      throw serviceError("Bukti transfer wajib dilampirkan.", 400);
    }
    const proofData = input.proofFile
      ? Buffer.from(await input.proofFile.arrayBuffer())
      : null;

    return prisma.$transaction(async tx => {
      const invoiceIds = [...new Set(input.invoiceIds)];
      const invoices = await tx.invoice.findMany({
        where: {
          id: { in: invoiceIds },
          ...(isStudent ? { studentId: user.studentId ?? "__unlinked__" } : {}),
        },
        include: { student: true },
        orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      });
      if (!invoiceIds.length || invoices.length !== invoiceIds.length) {
        throw serviceError("Satu atau beberapa tagihan tidak ditemukan atau bukan milik akun Anda.", 404);
      }
      if (invoices.some(invoice => invoice.status === InvoiceStatus.CANCELLED)) {
        throw serviceError("Tagihan yang dibatalkan tidak dapat menerima pembayaran.", 400);
      }

      if (isStudent) {
        const student = invoices[0].student;
        if (student.status === StudentStatus.CANDIDATE) {
          if (invoices.some(invoice => invoice.registration <= 0)) {
            throw serviceError("Peserta baru hanya dapat membayar tagihan pendaftaran.", 403);
          }
        } else if (student.status !== StudentStatus.ACTIVE) {
          throw serviceError("Akun murid tidak aktif untuk mengajukan pembayaran.", 403);
        }
      }

      const existingAllocations = await tx.paymentAllocation.findMany({
        where: { invoiceId: { in: invoiceIds }, payment: { status: PaymentStatus.PENDING } },
        select: { invoiceId: true, amount: true },
      });
      const reservedByInvoice = new Map<string, number>();
      for (const allocation of existingAllocations) {
        reservedByInvoice.set(
          allocation.invoiceId,
          (reservedByInvoice.get(allocation.invoiceId) ?? 0) + allocation.amount,
        );
      }

      let remaining = input.amount;
      const allocations: Array<{ invoiceId: string; amount: number }> = [];
      for (const invoice of invoices) {
        const outstanding = invoiceTotal(invoice) - invoice.paid - (reservedByInvoice.get(invoice.id) ?? 0);
        const amount = Math.min(remaining, Math.max(0, outstanding));
        if (amount > 0) {
          allocations.push({ invoiceId: invoice.id, amount });
          remaining -= amount;
        }
      }
      if (remaining > 0 || !allocations.length) {
        throw serviceError("Nominal melebihi sisa tagihan yang belum dibayar atau menunggu verifikasi.", 400);
      }

      const payment = await tx.payment.create({
        data: {
          id: `PAY-${randomUUID().slice(0, 12).toUpperCase()}`,
          amount: input.amount,
          method: input.method,
          date: input.date,
          note: input.note || null,
          proofName: input.proofFile?.name.replace(/[\\/]/g, "_").slice(0, 255) || null,
          proofData,
          proofMimeType: input.proofFile?.type || null,
          status: input.method === PaymentMethod.CASH ? PaymentStatus.VERIFIED : PaymentStatus.PENDING,
          verifiedAt: input.method === PaymentMethod.CASH ? new Date() : null,
          allocations: { create: allocations },
        },
        select: {
          id: true,
          amount: true,
          method: true,
          date: true,
          status: true,
          proofName: true,
          verifiedAt: true,
          allocations: { select: { invoiceId: true, amount: true } },
        },
      });

      if (payment.status === PaymentStatus.VERIFIED) {
        for (const allocation of allocations) {
          const invoice = invoices.find(item => item.id === allocation.invoiceId);
          if (!invoice) throw serviceError("Tagihan yang dipilih tidak lagi tersedia.", 409);
          const paid = invoice.paid + allocation.amount;
          await tx.invoice.update({
            where: { id: invoice.id },
            data: { paid, status: nextInvoiceStatus(paid, invoiceTotal(invoice)) },
          });
          if (invoice.registration > 0 && paid >= invoiceTotal(invoice)) {
            await tx.student.update({
              where: { id: invoice.studentId },
              data: {
                registrationPaid: true,
                shirtDelivered: true,
                moduleDelivered: true,
                ...(invoice.student.status === StudentStatus.CANDIDATE ? { status: StudentStatus.ACTIVE } : {}),
              },
            });
          }
        }
      }

      const studentNames = [...new Set(invoices.map(invoice => invoice.student.name))].join(", ");
      const action = input.method === PaymentMethod.CASH
        ? "Pembayaran tunai dicatat"
        : isStudent ? "Murid mengajukan pembayaran transfer" : "Admin mencatat pembayaran transfer";
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action,
          details: `${studentNames} · ${payment.amount} · ${allocations.map(item => item.invoiceId).join(", ")}`,
        },
      });
      await tx.activity.create({
        data: {
          id: `activity-${randomUUID()}`,
          icon: input.method === PaymentMethod.CASH ? "↗" : "▤",
          text: `Pembayaran ${payment.method === PaymentMethod.CASH ? "tunai dicatat" : isStudent ? "transfer diajukan" : "transfer dicatat Admin"} · ${studentNames}`,
          time: "Baru saja",
        },
      });
      return payment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },

  async verify(user: SessionUser, paymentId: string, approved: boolean, reason: string) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw serviceError("Hanya admin yang dapat memverifikasi pembayaran.", 403);
    }
    return prisma.$transaction(async tx => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: {
          id: true,
          amount: true,
          status: true,
          allocations: {
            select: {
              invoiceId: true,
              amount: true,
              invoice: {
                select: {
                  id: true,
                  studentId: true,
                  paid: true,
                  tuition: true,
                  discount: true,
                  intensive: true,
                  registration: true,
                  student: { select: { name: true, status: true } },
                },
              },
            },
          },
        },
      });
      if (!payment || payment.status !== PaymentStatus.PENDING) {
        throw serviceError("Pembayaran sudah diproses atau tidak ditemukan.", 404);
      }
      if (!payment.allocations.length) throw serviceError("Pembayaran tidak memiliki alokasi tagihan.", 400);

      if (approved) {
        for (const allocation of payment.allocations) {
          const otherPending = await tx.paymentAllocation.aggregate({
            where: {
              invoiceId: allocation.invoiceId,
              paymentId: { not: payment.id },
              payment: { status: PaymentStatus.PENDING },
            },
            _sum: { amount: true },
          });
          const invoice = allocation.invoice;
          const available = invoiceTotal(invoice) - invoice.paid - (otherPending._sum.amount ?? 0);
          if (allocation.amount > available) {
            throw serviceError("Alokasi melebihi sisa tagihan; periksa pembayaran lain yang menunggu verifikasi.", 409);
          }
        }
        for (const allocation of payment.allocations) {
          const invoice = allocation.invoice;
          const paid = invoice.paid + allocation.amount;
          await tx.invoice.update({
            where: { id: invoice.id },
            data: { paid, status: nextInvoiceStatus(paid, invoiceTotal(invoice)) },
          });
          if (invoice.registration > 0 && paid >= invoiceTotal(invoice)) {
            await tx.student.update({
              where: { id: invoice.studentId },
              data: {
                registrationPaid: true,
                shirtDelivered: true,
                moduleDelivered: true,
                ...(invoice.student.status === StudentStatus.CANDIDATE ? { status: StudentStatus.ACTIVE } : {}),
              },
            });
          }
        }
      }

      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: approved
          ? { status: PaymentStatus.VERIFIED, verifiedAt: new Date(), rejectedAt: null, rejectionReason: null }
          : { status: PaymentStatus.REJECTED, rejectedAt: new Date(), rejectionReason: reason },
        select: { id: true, status: true, verifiedAt: true, rejectedAt: true, rejectionReason: true },
      });
      const studentNames = [...new Set(payment.allocations.map(item => item.invoice.student.name))].join(", ");
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: approved ? "Pembayaran diverifikasi" : "Pembayaran ditolak",
          details: `${studentNames} · ${payment.amount}${approved ? "" : ` · ${reason}`}`,
        },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },
};
