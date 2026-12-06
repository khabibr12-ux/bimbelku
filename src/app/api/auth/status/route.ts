import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi. Isi koneksi Neon pada file .env." },
      { status: 503 },
    );
  }

  try {
    const count = await prisma.user.count();
    return NextResponse.json({ setupRequired: count === 0 });
  } catch (error) {
    console.error("Pemeriksaan status setup gagal.", error);
    return NextResponse.json(
      { error: "Database belum dapat dihubungi. Periksa DATABASE_URL dan status database Neon." },
      { status: 503 },
    );
  }
}
