import { NextRequest, NextResponse } from "next/server";
import { adminAccountController } from "@/controllers/adminAccountController";
import { requireUser } from "@/lib/session";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN"]);
    return NextResponse.json({ accounts: await adminAccountController.list(user) });
  } catch (error) {
    return failure(error, "Gagal membaca akun Admin.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN"]);
    const account = await adminAccountController.save(user, await request.json());
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat akun Admin.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN"]);
    const account = await adminAccountController.save(user, await request.json());
    return NextResponse.json({ account });
  } catch (error) {
    return failure(error, "Gagal mengubah akun Admin.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN"]);
    const result = await adminAccountController.remove(user, await request.json());
    return NextResponse.json(result);
  } catch (error) {
    return failure(error, "Gagal menghapus akun Admin.");
  }
}
