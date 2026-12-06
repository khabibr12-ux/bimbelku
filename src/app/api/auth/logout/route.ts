import { NextResponse } from "next/server";
import { destroySession } from "@/lib/session";

export async function POST() {
  await destroySession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set("bimbel_session", "", { httpOnly: true, expires: new Date(0), path: "/" });
  return response;
}
