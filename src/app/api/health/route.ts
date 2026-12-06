import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { ok: false, database: "Neon PostgreSQL", error: "DATABASE_URL belum dikonfigurasi." },
      { status: 503 },
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, database: "Neon PostgreSQL" });
  } catch (error) {
    console.error("Pemeriksaan koneksi database gagal.", error);
    return NextResponse.json(
      { ok: false, database: "Neon PostgreSQL", error: "Database belum dapat dihubungi." },
      { status: 503 },
    );
  }
}
