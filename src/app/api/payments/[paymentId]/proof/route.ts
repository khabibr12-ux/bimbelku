import { Buffer } from "node:buffer";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paymentId: string }> },
) {
  try {
    await requireUser(["SUPER_ADMIN", "ADMIN"]);
    const { paymentId } = await params;
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      select: { proofData: true, proofMimeType: true, proofName: true },
    });
    if (!payment?.proofData || !payment.proofMimeType) {
      return NextResponse.json({ error: "Bukti pembayaran tidak ditemukan." }, { status: 404 });
    }

    const mimeType = allowedTypes.has(payment.proofMimeType)
      ? payment.proofMimeType
      : "application/octet-stream";
    const fileName = (payment.proofName || "bukti-transfer").replace(/[\r\n"]/g, "_");
    return new NextResponse(Buffer.from(payment.proofData), {
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `attachment; filename="bukti-transfer"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const status = error instanceof Error && "status" in error && typeof error.status === "number"
      ? error.status
      : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membaca bukti pembayaran." },
      { status },
    );
  }
}
