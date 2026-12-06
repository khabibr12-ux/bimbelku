import { NextRequest, NextResponse } from "next/server";
import { reportController } from "@/controllers/reportController";
import { requireUser } from "@/lib/session";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR", "STUDENT"]);
    return NextResponse.json({ deliveries: await reportController.list(user) });
  } catch (error) {
    return failure(error, "Gagal membaca riwayat laporan.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TUTOR"]);
    const delivery = await reportController.prepare(user, await request.json());
    return NextResponse.json({ delivery }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal menyiapkan laporan.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const delivery = await reportController.markSent(user, await request.json());
    return NextResponse.json({ delivery });
  } catch (error) {
    return failure(error, "Gagal memperbarui status laporan.");
  }
}
