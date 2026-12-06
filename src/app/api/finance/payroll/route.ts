import { NextRequest, NextResponse } from "next/server";
import { financeController } from "@/controllers/financeController";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { SchoolLevel } from "@prisma/client";

export async function GET() {
  try {
    await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const [tutors, settings] = await Promise.all([
      prisma.tutor.findMany({
        include: {
          tutorSessions: { where: { status: "completed" }, select: { id: true } },
          payrolls: { where: { status: "paid" }, select: { amount: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.setting.findUnique({ where: { id: "default" } }),
    ]);
    if (!settings) throw Object.assign(new Error("Tarif honor belum diatur."), { status: 503 });
    const payroll = tutors.map(tutor => {
      const rate = tutor.level === SchoolLevel.SD ? settings.sdTutorRate : settings.smpTutorRate;
      const sessions = tutor.tutorSessions.length;
      const paid = tutor.payrolls.reduce((sum, item) => sum + item.amount, 0);
      return { id: tutor.id, name: tutor.name, sessions, rate, earned: sessions * rate, paid, due: Math.max(0, sessions * rate - paid) };
    });
    return NextResponse.json({ payroll });
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membaca honor tentor." }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const payroll = await financeController.payTutor(user, await request.json());
    return NextResponse.json({ payroll }, { status: 201 });
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mencatat pembayaran honor." }, { status });
  }
}
