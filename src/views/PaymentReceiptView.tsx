import { notFound, redirect } from "next/navigation";
import { Prisma, Role } from "@prisma/client";
import { PrintButton } from "@/components/ui/PrintButton";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);

const date = (value: Date) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(value);

const returnPaths: Partial<Record<Role, string>> = {
  SUPER_ADMIN: "/super-admin/pembayaran",
  ADMIN: "/admin/pembayaran",
  STUDENT: "/murid/tagihan",
  PARENT: "/orang-tua/pembayaran",
};

export async function PaymentReceiptView({ paymentId }: { paymentId: string }) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/pembayaran/${paymentId}/struk`)}`);
  if (user.role === Role.TUTOR) notFound();
  let allocationScope: Prisma.PaymentAllocationWhereInput | undefined;
  if (user.role === Role.STUDENT) {
    allocationScope = { invoice: { studentId: user.studentId ?? "__unlinked__" } };
  } else if (user.role === Role.PARENT) {
    allocationScope = { invoice: { student: { familyId: user.familyId ?? "__unlinked__" } } };
  }

  const payment = await prisma.payment.findFirst({
    where: {
      id: paymentId,
      status: "VERIFIED",
      ...(allocationScope ? { allocations: { some: allocationScope } } : {}),
    },
    select: {
      id: true,
      date: true,
      verifiedAt: true,
      method: true,
      allocations: {
        where: allocationScope,
        select: {
          amount: true,
          invoice: {
            select: {
              period: true,
              tuition: true,
              discount: true,
              intensive: true,
              registration: true,
              student: { select: { name: true, level: true, grade: true } },
            },
          },
        },
      },
    },
  });
  if (!payment || !payment.allocations.length) notFound();

  const total = payment.allocations.reduce((sum, allocation) => sum + allocation.amount, 0);

  return (
    <main style={{ maxWidth: 720, margin: "32px auto", padding: 24, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div><div className="eyebrow">BIMBEL CERDAS · BUKTI PEMBAYARAN</div><h1 style={{ margin: "6px 0" }}>Struk pembayaran</h1></div>
        <PrintButton />
      </div>
      <article id="printable-receipt">
        <header><h1>Bimbel Cerdas</h1><p>Struk pembayaran terverifikasi</p></header>
        <hr />
        <p><strong>Status:</strong> Terverifikasi</p>
        <p><strong>ID pembayaran:</strong> {payment.id}</p>
        <p><strong>Tanggal pembayaran:</strong> {date(payment.date)}</p>
        <p><strong>Tanggal verifikasi:</strong> {date(payment.verifiedAt || payment.date)}</p>
        <p><strong>Metode:</strong> {payment.method === "TRANSFER" ? "Transfer" : "Tunai"}</p>
        <h2>Rincian pembayaran</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Murid</th><th>Periode</th><th>Jenis tagihan</th><th>Jumlah dibayar</th></tr></thead>
            <tbody>
              {payment.allocations.map((allocation, index) => (
                <tr key={`${allocation.invoice.period}-${allocation.invoice.student.name}-${index}`}>
                  <td>{allocation.invoice.student.name} · {allocation.invoice.student.level} {allocation.invoice.student.grade}</td>
                  <td>{allocation.invoice.period}</td>
                  <td>{[
                    allocation.invoice.registration > 0 ? "Pendaftaran" : "",
                    allocation.invoice.tuition > 0 ? "SPP" : "",
                    allocation.invoice.intensive > 0 ? "Intensif" : "",
                  ].filter(Boolean).join(" + ") || "Tagihan lain"}</td>
                  <td>{money(allocation.amount)}</td>
                </tr>
              ))}
              <tr><th colSpan={3}>Total</th><th>{money(total)}</th></tr>
            </tbody>
          </table>
        </div>
        <footer style={{ marginTop: 28, color: "#718098", fontSize: 12 }}>
          Struk ini dicetak melalui akun Bimbelku dan dapat disimpan sebagai PDF.
        </footer>
      </article>
      <p className="print-actions" style={{ marginTop: 20 }}>
        <a className="btn btn-small" href={returnPaths[user.role] || "/"}>Kembali</a>
      </p>
    </main>
  );
}
