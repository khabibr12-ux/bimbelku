import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

type Credentials = { username: string; password: string };

function isCredentials(value: unknown): value is Credentials {
  return (
    typeof value === "object" &&
    value !== null &&
    "username" in value &&
    typeof value.username === "string" &&
    "password" in value &&
    typeof value.password === "string"
  );
}

async function main() {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;

  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    throw new Error("Input reset password tidak valid.");
  }

  if (!isCredentials(parsed)) {
    throw new Error("Username dan kata sandi harus diberikan.");
  }

  const username = parsed.username.trim();
  if (!username) throw new Error("Username tidak boleh kosong.");
  if (parsed.password.length < 12 || parsed.password.length > 128) {
    throw new Error("Kata sandi harus memiliki 12–128 karakter.");
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });
    if (!user) throw new Error(`Akun "${username}" tidak ditemukan.`);

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { password: passwordHash },
      }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    console.log(`Kata sandi akun "${username}" berhasil diperbarui.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
