import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { AccountStatus, Prisma, Role, SchoolLevel } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type TutorInput = {
  name: string;
  level: SchoolLevel;
  phone: string;
  competency: string;
  isSubstitute: boolean;
  username: string;
  password: string;
};

type TutorAccountInput = {
  tutorId: string;
  username: string;
  password: string;
  status: AccountStatus;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

async function assertUsernameAvailable(
  tx: Prisma.TransactionClient,
  username: string,
  userId?: string,
) {
  const existing = await tx.user.findFirst({
    where: {
      username: { equals: username, mode: "insensitive" },
      ...(userId ? { id: { not: userId } } : {}),
    },
    select: { id: true },
  });
  if (existing) throw failure("Username sudah digunakan.", 409);
}

export const tutorService = {
  async create(input: TutorInput) {
    return prisma.$transaction(async tx => {
      await assertUsernameAvailable(tx, input.username);
      const tutor = await tx.tutor.create({
        data: {
          id: `T-${randomUUID().slice(0, 8).toUpperCase()}`,
          name: input.name,
          level: input.level,
          phone: input.phone,
          competency: input.competency,
          isSubstitute: input.isSubstitute,
        },
      });
      await tx.user.create({
        data: {
          username: input.username,
          password: await bcrypt.hash(input.password, 12),
          role: Role.TUTOR,
          status: AccountStatus.ACTIVE,
          tutorId: tutor.id,
        },
      });
      return tutor;
    });
  },

  async manageAccount(input: TutorAccountInput) {
    return prisma.$transaction(async tx => {
      const tutor = await tx.tutor.findUnique({ where: { id: input.tutorId }, select: { id: true } });
      if (!tutor) throw failure("Data tentor tidak ditemukan.", 404);
      const existing = await tx.user.findUnique({ where: { tutorId: input.tutorId } });
      if (existing && existing.role !== Role.TUTOR) {
        throw failure("Akun yang terhubung bukan akun tentor.", 409);
      }
      await assertUsernameAvailable(tx, input.username, existing?.id);
      const password = await bcrypt.hash(input.password, 12);
      if (existing) {
        const account = await tx.user.update({
          where: { id: existing.id },
          data: { username: input.username, password, status: input.status },
          select: { id: true, username: true, role: true, status: true, tutorId: true },
        });
        await tx.session.deleteMany({ where: { userId: existing.id } });
        return account;
      }
      return tx.user.create({
        data: {
          username: input.username,
          password,
          role: Role.TUTOR,
          status: input.status,
          tutorId: tutor.id,
        },
        select: { id: true, username: true, role: true, status: true, tutorId: true },
      });
    });
  },
};
