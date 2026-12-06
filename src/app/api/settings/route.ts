import { NextRequest, NextResponse } from "next/server";
import { settingController } from "@/controllers/settingController";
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
    return NextResponse.json({ settings: await settingController.read(user) });
  } catch (error) {
    return failure(error, "Gagal membaca pengaturan.");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN"]);
    const settings = await settingController.update(user, await request.json());
    return NextResponse.json({ settings });
  } catch (error) {
    return failure(error, "Gagal menyimpan pengaturan.");
  }
}
