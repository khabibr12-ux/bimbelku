import { NextRequest, NextResponse } from "next/server";
import { paymentController } from "@/controllers/paymentController";
import { requireUser } from "@/lib/session";
import { paymentModel } from "@/models/paymentModel";

function failure(error: unknown, fallback: string) {
  const status = error instanceof Error && "status" in error && typeof error.status === "number"
    ? error.status
    : 500;
  return NextResponse.json(
    { error: error instanceof Error ? error.message : fallback },
    { status },
  );
}

export async function GET() {
  try {
    await requireUser(["SUPER_ADMIN", "ADMIN"]);
    return NextResponse.json({ payments: await paymentModel.list() });
  } catch (error) {
    return failure(error, "Gagal membaca pembayaran.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "STUDENT"]);
    const contentType = request.headers.get("content-type") || "";
    const input = contentType.includes("multipart/form-data")
      ? await request.formData()
      : await request.json();
    const payment = await paymentController.create(user, input);
    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    return failure(error, "Gagal mencatat pembayaran.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const payment = await paymentController.verify(user, await request.json());
    return NextResponse.json({ payment });
  } catch (error) {
    return failure(error, "Gagal memproses verifikasi pembayaran.");
  }
}
