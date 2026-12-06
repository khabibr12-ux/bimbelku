import { NextRequest, NextResponse } from "next/server";
import { parentAccountController } from "@/controllers/parentAccountController";
import { requireUser } from "@/lib/session";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    return NextResponse.json({ families: await parentAccountController.list(user) });
  } catch (error) {
    return failure(error, "Gagal membaca data akun orang tua.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const account = await parentAccountController.save(user, await request.json());
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat akun orang tua.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const account = await parentAccountController.save(user, await request.json());
    return NextResponse.json({ account });
  } catch (error) {
    return failure(error, "Gagal mengelola akun orang tua.");
  }
}
