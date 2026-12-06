import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import type { Role } from "@prisma/client";

export type SessionUser = {
  id: string;
  username: string;
  role: Role;
  studentId: string | null;
  tutorId: string | null;
  familyId: string | null;
};

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await prisma.session.create({
    data: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
      userId,
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
    },
  });
  return token;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("bimbel_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findFirst({
    where: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt: { gt: new Date() },
      user: { status: "ACTIVE" },
    },
    include: { user: true },
  });
  if (!session) return null;
  return {
    id: session.user.id,
    username: session.user.username,
    role: session.user.role,
    studentId: session.user.studentId,
    tutorId: session.user.tutorId,
    familyId: session.user.familyId,
  };
}

export async function requireUser(roles?: Role[]) {
  const user = await getSessionUser();
  if (!user) throw Object.assign(new Error("Silakan masuk terlebih dahulu."), { status: 401 });
  if (roles && !roles.includes(user.role)) throw Object.assign(new Error("Akses ditolak."), { status: 403 });
  return user;
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get("bimbel_session")?.value;
  if (token) {
    await prisma.session.deleteMany({
      where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    });
  }
}
