import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { AccountStatus, Prisma, Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { adminAccountModel } from "@/models/adminAccountModel";

type AdminInput = {
  id?: string;
  username: string;
  password?: string;
  status?: AccountStatus;
};

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function assertSuperAdmin(user: SessionUser) {
  if (user.role !== Role.SUPER_ADMIN) throw failure("Hanya Super Admin yang dapat mengelola akun Admin.", 403);
}

async function assertUsernameAvailable(tx: Prisma.TransactionClient, username: string, userId?: string) {
  const existing = await tx.user.findFirst({
    where: {
      username: { equals: username, mode: "insensitive" },
      ...(userId ? { id: { not: userId } } : {}),
    },
    select: { id: true },
  });
  if (existing) throw failure("Username sudah digunakan.", 409);
}

export const adminAccountService = {
  list(user: SessionUser) {
    assertSuperAdmin(user);
    return adminAccountModel.list();
  },

  async save(user: SessionUser, input: AdminInput) {
    assertSuperAdmin(user);
    return prisma.$transaction(async tx => {
      await assertUsernameAvailable(tx, input.username, input.id);
      if (!input.id) {
        if (!input.password) throw failure("Kata sandi minimal 12 karakter wajib diisi.", 400);
        const account = await tx.user.create({
          data: {
            username: input.username,
            password: await bcrypt.hash(input.password, 12),
            role: Role.ADMIN,
            status: input.status || AccountStatus.ACTIVE,
          },
          select: { id: true, username: true, status: true, createdAt: true },
        });
        await tx.auditLog.create({
          data: {
            id: `LOG-${randomUUID()}`,
            actorId: user.id,
            actorName: user.username,
            action: "Akun Admin dibuat",
            details: account.username,
          },
        });
        return account;
      }

      const current = await tx.user.findUnique({ where: { id: input.id } });
      if (!current || current.role !== Role.ADMIN) throw failure("Akun Admin tidak ditemukan.", 404);
      const account = await tx.user.update({
        where: { id: current.id },
        data: {
          username: input.username,
          status: input.status || current.status,
          ...(input.password ? { password: await bcrypt.hash(input.password, 12) } : {}),
        },
        select: { id: true, username: true, status: true, createdAt: true },
      });
      await tx.session.deleteMany({ where: { userId: current.id } });
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Akun Admin diperbarui",
          details: account.username,
        },
      });
      return account;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 15_000 });
  },

  async remove(user: SessionUser, id: string) {
    assertSuperAdmin(user);
    return prisma.$transaction(async tx => {
      const account = await tx.user.findUnique({ where: { id }, select: { id: true, username: true, role: true } });
      if (!account || account.role !== Role.ADMIN) throw failure("Akun Admin tidak ditemukan.", 404);
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Akun Admin dihapus",
          details: account.username,
        },
      });
      await tx.user.delete({ where: { id } });
      return { id };
    });
  },
};
