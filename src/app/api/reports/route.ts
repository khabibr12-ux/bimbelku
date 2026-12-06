import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { reportModel } from "@/models/reportModel";

export async function GET() {
  try {
    await requireUser(["SUPER_ADMIN","ADMIN"]);
    const [payments, expenses, incomes] = await reportModel.finance();
    return NextResponse.json({ report: { payments: payments._sum.amount || 0, expenses: expenses._sum.amount || 0, incomes: incomes._sum.amount || 0 } });
  } catch (error) {
    const status = error instanceof Object && "status" in error ? Number((error as {status:number}).status) : 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat laporan." }, { status });
  }
}
