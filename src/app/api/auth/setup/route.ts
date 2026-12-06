import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Role, AccountStatus } from "@prisma/client";

export async function POST(request: NextRequest) {
  if (await prisma.user.count()) return NextResponse.json({ error: "Akun awal sudah dibuat." }, { status: 409 });
  const body = await request.json();
  const accounts = body.accounts as Record<string, { username: string; password: string }>;
  if (!accounts) return NextResponse.json({ error: "Data akun tidak valid." }, { status: 400 });
  const mappings = [
    ["owner", Role.SUPER_ADMIN],
    ["admin", Role.ADMIN],
    ["tutor", Role.TUTOR],
    ["student", Role.STUDENT],
  ] as const;
  await prisma.$transaction(async tx => {
    for (const [key, role] of mappings) {
      const account = accounts[key];
      if (!account || account.password.length < 12) throw Object.assign(new Error("Username dan kata sandi 12 karakter wajib diisi untuk setiap aktor."), { status: 400 });
      await tx.user.create({
        data: { username: account.username, password: await bcrypt.hash(account.password, 12), role, status: AccountStatus.ACTIVE },
      });
    }
  }).catch(error => {
    throw error;
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
