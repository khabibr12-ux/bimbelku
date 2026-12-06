import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  AccountStatus,
  InvoiceStatus,
  Prisma,
  Role,
  SchoolLevel,
  StudentStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

type RegistrationInput = {
  name: string;
  parent: string;
  phone: string;
  level: SchoolLevel;
  grade: number;
  username: string;
  password: string;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("62")) return `0${digits.slice(2)}`;
  if (digits.startsWith("8")) return `0${digits}`;
  return digits;
}

export const registrationService = {
  async register(input: RegistrationInput) {
    return prisma.$transaction(async tx => {
      if (!await tx.user.count()) throw failure("Setup akun pengelola perlu diselesaikan terlebih dahulu.", 409);
      const existingUser = await tx.user.findFirst({
        where: { username: { equals: input.username, mode: "insensitive" } },
        select: { id: true },
      });
      if (existingUser) throw failure("Username sudah digunakan. Pilih username lain.", 409);

      const settings = await tx.setting.findUnique({ where: { id: "default" } });
      if (!settings) throw failure("Data pengaturan belum tersedia.", 503);
      const students = await tx.student.findMany({
        select: { id: true, phone: true, familyId: true, joined: true, status: true },
      });
      const maxNumber = students.reduce((max, student) => {
        const match = /^m-(\d+)$/i.exec(student.id);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 1000);
      const studentId = `m-${maxNumber + 1}`;
      const phoneKey = normalizePhone(input.phone);
      const sibling = students.find(student => normalizePhone(student.phone) === phoneKey);
      const familyId = sibling?.familyId || `kel-${studentId.slice(2)}`;
      const familyMembers = students.filter(student =>
        student.familyId === familyId && student.status !== StudentStatus.GRADUATED,
      );
      const discount = familyMembers.length ? Math.round(settings.registrationFee * 0.1) : 0;
      const joined = new Date();
      const joinedDate = new Date(`${joined.toISOString().slice(0, 10)}T00:00:00.000Z`);
      const period = joined.toISOString().slice(0, 7);
      const registrationFee = settings.registrationFee;
      const registrationPaid = registrationFee === 0;

      await tx.family.upsert({
        where: { id: familyId },
        update: { phone: input.phone },
        create: { id: familyId, name: input.parent, phone: input.phone },
      });
      const student = await tx.student.create({
        data: {
          id: studentId,
          name: input.name,
          familyId,
          parent: input.parent,
          phone: input.phone,
          level: input.level,
          grade: String(input.grade),
          program: `Reguler ${input.level}`,
          status: registrationPaid ? StudentStatus.ACTIVE : StudentStatus.CANDIDATE,
          joined,
          registrationPaid,
          shirtDelivered: registrationPaid,
          moduleDelivered: registrationPaid,
        },
      });
      const user = await tx.user.create({
        data: {
          username: input.username,
          password: await bcrypt.hash(input.password, 12),
          role: Role.STUDENT,
          status: AccountStatus.ACTIVE,
          studentId: student.id,
        },
      });
      const sessionToken = randomBytes(32).toString("hex");
      await tx.session.create({
        data: {
          tokenHash: createHash("sha256").update(sessionToken).digest("hex"),
          userId: user.id,
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
        },
      });
      let invoiceId: string | null = null;
      if (registrationFee > 0) {
        invoiceId = `INV-${period.replace("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`;
        await tx.invoice.create({
          data: {
            id: invoiceId,
            studentId,
            period,
            tuition: 0,
            discount,
            intensive: 0,
            registration: registrationFee,
            dueDate: joinedDate,
            paid: 0,
            status: InvoiceStatus.UNPAID,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Murid mendaftar",
          details: `${student.name} · ${student.level} ${student.grade}`,
        },
      });
      return {
        studentId,
        invoiceId,
        registrationDiscount: discount,
        registrationAmount: Math.max(0, registrationFee - discount),
        sessionToken,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },
};
