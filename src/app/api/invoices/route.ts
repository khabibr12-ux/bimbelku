import { NextRequest, NextResponse } from "next/server";
import { invoiceController } from "@/controllers/invoiceController";
import { requireUser } from "@/lib/session";
import { invoiceModel } from "@/models/invoiceModel";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status });
}

export async function GET() {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "STUDENT"]);
    const studentId = user.role === "STUDENT" ? user.studentId ?? "__unlinked__" : undefined;
    return NextResponse.json({ invoices: await invoiceModel.list(studentId) });
  } catch (error) {
    return failure(error, "Gagal membaca tagihan.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const invoice = await invoiceController.create(user, await request.json());
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal membuat tagihan.");
  }
}
