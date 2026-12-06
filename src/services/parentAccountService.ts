import bcrypt from "bcryptjs";
import { AccountStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/session";
import { parentAccountModel } from "@/models/parentAccountModel";

type ParentAccountInput = {
  familyId: string;
  username: string;
  password: string;
  status: AccountStatus;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

async function assertUsernameAvailable(
  tx: import("@prisma/client").Prisma.TransactionClient,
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

export const parentAccountService = {
  async list(user: SessionUser) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw failure("Akses manajemen akun orang tua ditolak.", 403);
    }
    return parentAccountModel.listFamilies();
  },

  async save(user: SessionUser, input: ParentAccountInput) {
    if (user.role !== Role.ADMIN && user.role !== Role.SUPER_ADMIN) {
      throw failure("Hanya Admin yang dapat mengelola akun orang tua.", 403);
    }
    return prisma.$transaction(async tx => {
      const family = await tx.family.findUnique({ where: { id: input.familyId }, select: { id: true } });
      if (!family) throw failure("Keluarga tidak ditemukan.", 404);
      if (!await tx.student.count({ where: { familyId: family.id } })) {
        throw failure("Akun orang tua hanya dapat dibuat untuk keluarga yang memiliki murid.", 409);
      }
      const existing = await tx.user.findUnique({ where: { familyId: family.id } });
      if (existing && existing.role !== Role.PARENT) {
        throw failure("Akun yang terhubung ke keluarga bukan akun orang tua.", 409);
      }
      await assertUsernameAvailable(tx, input.username, existing?.id);
      const password = await bcrypt.hash(input.password, 12);
      if (!existing) {
        return tx.user.create({
          data: {
            username: input.username,
            password,
            role: Role.PARENT,
            status: input.status,
            familyId: family.id,
          },
          select: { id: true, username: true, role: true, status: true, familyId: true },
        });
      }
      const account = await tx.user.update({
        where: { id: existing.id },
        data: { username: input.username, password, status: input.status },
        select: { id: true, username: true, role: true, status: true, familyId: true },
      });
      await tx.session.deleteMany({ where: { userId: existing.id } });
      return account;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
  },
};
