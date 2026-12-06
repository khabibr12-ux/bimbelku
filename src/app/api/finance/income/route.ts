import { NextRequest, NextResponse } from "next/server";
import { financeController } from "@/controllers/financeController";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const income = await financeController.recordIncome(user, await request.json());
    return NextResponse.json({ income }, { status: 201 });
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mencatat pemasukan." }, { status });
  }
}
