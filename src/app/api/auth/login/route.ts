import { NextRequest, NextResponse } from "next/server";
import { authController } from "@/controllers/authController";
import type { Role } from "@prisma/client";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const roleMap: Record<string, Role> = {
    "Super Admin": "SUPER_ADMIN",
    Admin: "ADMIN",
    Tentor: "TUTOR",
    Murid: "STUDENT",
    "Orang Tua/Wali": "PARENT",
  };
  const role = roleMap[String(body.role)];
  if (!role || typeof body.username !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "Data login tidak valid." }, { status: 400 });
  }
  const result = await authController.login(body.username.trim(), body.password, role);
  if (!result) return NextResponse.json({ error: "Aktor, username, atau kata sandi tidak sesuai." }, { status: 401 });
  const response = NextResponse.json({ user: { id: result.user.id, username: result.user.username, role: result.user.role } });
  response.cookies.set("bimbel_session", result.token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 12 * 60 * 60,
    path: "/",
  });
  return response;
}
