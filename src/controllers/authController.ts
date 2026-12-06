import { scryptSync, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import type { Role } from "@prisma/client";

function verifyLegacyPassword(password: string, encoded: string): boolean {
  const parts = encoded.split("$");
  if (
    parts.length !== 3 ||
    parts[0] !== "scrypt" ||
    !/^[a-f0-9]+$/i.test(parts[1]) ||
    !/^[a-f0-9]{128}$/i.test(parts[2])
  ) {
    return false;
  }
  const expected = Buffer.from(parts[2], "hex");
  const actual = scryptSync(password, parts[1], 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(actual, expected);
}

export const authController = {
  async login(username: string, password: string, role: Role) {
    const user = await prisma.user.findFirst({
      where: { username: { equals: username.trim(), mode: "insensitive" } },
    });
    if (!user || user.role !== role || user.status !== "ACTIVE") return null;

    const isLegacyHash = user.password.startsWith("scrypt$");
    const passwordMatches = isLegacyHash
      ? verifyLegacyPassword(password, user.password)
      : await bcrypt.compare(password, user.password);
    if (!passwordMatches) return null;

    if (isLegacyHash) {
      await prisma.user.update({
        where: { id: user.id },
        data: { password: await bcrypt.hash(password, 12) },
      });
    }
    return { user, token: await createSession(user.id) };
  },
};