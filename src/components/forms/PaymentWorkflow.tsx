"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PaymentReviewQueue } from "@/components/forms/PaymentReviewQueue";

type Props = {
  isStudent: boolean;
  canRecordPayment: boolean;
  invoices: Array<{ id: string; label: string; outstanding: number }>;
  pendingPayments: Array<{ id: string; label: string; proofName: string | null; proofAvailable: boolean }>;
  invoiceLedger?: Array<{
    id: string;
    student: string;
    period: string;
    dueDate: string;
    tuition: number;
    discount: number;
    intensive: number;
    registration: number;
    total: number;
    paid: number;
    outstanding: number;
    status: string;
  }>;
  paymentHistory?: Array<{
    id: string;
    date: string;
    amount: number;
    method: string;
    periods: string;
    students: string;
    status: "PENDING" | "VERIFIED" | "REJECTED";
    rejectionReason: string | null;
  }>;
};

const paymentStatusLabels = {
  PENDING: "Menunggu verifikasi",
  VERIFIED: "Terverifikasi",
  REJECTED: "Ditolak",
};

function today() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function PaymentWorkflow({
  isStudent,
  canRecordPayment,
  invoices,
  pendingPayments,
  invoiceLedger = [],
  paymentHistory = [],
}: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [method, setMethod] = useState<"CASH" | "TRANSFER">(isStudent ? "TRANSFER" : "CASH");

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const invoiceIds = form.getAll("invoiceIds").map(String);
    if (!invoiceIds.length) {
      setMessage("Pilih minimal satu tagihan yang akan dibayar.");
      return;
    }
    const selectedMethod = isStudent ? "TRANSFER" : String(form.get("method"));
    form.set("method", selectedMethod);
    setSaving(true);
    setMessage("");
    const payload = {
      invoiceIds,
      amount: Number(form.get("amount")),
      method: selectedMethod,
      date: String(form.get("date") || ""),
      note: String(form.get("note") || ""),
    };

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        ...(isStudent || selectedMethod === "TRANSFER"
          ? { body: form }
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Pembayaran gagal disimpan.");
        return;
      }
      formElement.reset();
      setMessage(selectedMethod === "CASH"
        ? "Pembayaran tunai tercatat, terverifikasi, dan saldo tagihan diperbarui."
        : "Transfer tercatat dan menunggu verifikasi Admin.");
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{isStudent ? "Ajukan pembayaran transfer" : "Tagihan & pembayaran"}</h2>
          <div className="panel-subtitle">
            {isStudent ? "Pilih satu atau beberapa tagihan milik akun Anda; nominal dialokasikan sesuai jatuh tempo." : "Pilih tagihan, metode, nominal, dan tanggal transaksi."}
          </div>
        </div>
      </div>
      {canRecordPayment && invoices.length ? (
        <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submitPayment}>
          <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>{isStudent ? "Pilih tagihan yang akan dibayar" : "Pilih tagihan (bisa beberapa)"}</legend>
            <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
              {invoices.map(invoice => (
                <label key={invoice.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 10 }}>
                  <input type="checkbox" name="invoiceIds" value={invoice.id} />
                  <span style={{ flex: 1 }}>{invoice.label}</span>
                  <strong>Rp {invoice.outstanding.toLocaleString("id-ID")}</strong>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="paymentAmount">Nominal (Rp)</label>
            <input id="paymentAmount" name="amount" type="number" min="1" step="1" required />
          </div>
          {!isStudent ? (
            <div className="field">
              <label htmlFor="paymentMethod">Metode pembayaran</label>
              <select id="paymentMethod" name="method" value={method} onChange={event => setMethod(event.target.value as "CASH" | "TRANSFER")}>
                <option value="CASH">Tunai · langsung terverifikasi</option>
                <option value="TRANSFER">Transfer · menunggu verifikasi</option>
              </select>
            </div>
          ) : null}
          {isStudent || method === "TRANSFER" ? (
            <div className="field">
              <label htmlFor="proof">Bukti transfer</label>
              <input id="proof" name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required />
            </div>
          ) : null}
          {!isStudent ? (
            <div className="field">
              <label htmlFor="paymentDate">Tanggal pembayaran</label>
              <input id="paymentDate" name="date" type="date" defaultValue={today()} required />
            </div>
          ) : null}
          <div className="field full">
            <label htmlFor="paymentNote">Catatan</label>
            <textarea id="paymentNote" name="note" maxLength={500} />
          </div>
          {isStudent || method === "TRANSFER" ? (
            <div className="field full">
              <span className="field-help">
                Unggah bukti transfer JPG, PNG, WebP, atau PDF (maksimal 3 MB). Transfer menunggu verifikasi Admin.
                {isStudent ? " Status peserta dan benefit kaos/modul aktif setelah tagihan pendaftaran lunas dan diverifikasi." : ""}
              </span>
            </div>
          ) : null}
          <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Menyimpan…" : isStudent ? "Ajukan pembayaran" : method === "CASH" ? "Simpan pembayaran tunai" : "Catat transfer"}
            </button>
            {message ? <span role="status" className="field-help">{message}</span> : null}
          </div>
        </form>
      ) : canRecordPayment ? (
        <div className="empty-state"><strong>Tidak ada tagihan yang dapat dibayar</strong>Semua tagihan sudah lunas atau belum dibuat.</div>
      ) : null}
      {!isStudent && pendingPayments.length ? <PaymentReviewQueue payments={pendingPayments} /> : null}
      {isStudent && paymentHistory.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Periode</th><th>Metode</th><th>Nominal</th><th>Status</th><th>Struk / keterangan</th></tr></thead>
            <tbody>
              {paymentHistory.map(payment => (
                <tr key={payment.id}>
                  <td>{payment.date}</td>
                  <td>{payment.periods || "Pendaftaran"}</td>
                  <td>{payment.method === "CASH" ? "Tunai" : "Transfer"}</td>
                  <td>Rp {payment.amount.toLocaleString("id-ID")}</td>
                  <td>{paymentStatusLabels[payment.status]}</td>
                  <td>
                    {payment.status === "VERIFIED"
                      ? <a className="btn btn-small btn-secondary" href={`/pembayaran/${encodeURIComponent(payment.id)}/struk`}>Cetak struk</a>
                      : payment.status === "REJECTED"
                        ? payment.rejectionReason || "Silakan perbaiki pengajuan pembayaran."
                        : "Menunggu pemeriksaan Admin."}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {!isStudent && paymentHistory.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Murid</th><th>Periode</th><th>Metode</th><th>Nominal</th><th>Status</th><th>ID transaksi</th><th>Struk / catatan</th></tr></thead>
            <tbody>
              {paymentHistory.map(payment => (
                <tr key={payment.id}>
                  <td>{payment.date}</td>
                  <td>{payment.students}</td>
                  <td>{payment.periods}</td>
                  <td>{payment.method === "CASH" ? "Tunai" : "Transfer"}</td>
                  <td>Rp {payment.amount.toLocaleString("id-ID")}</td>
                  <td>{paymentStatusLabels[payment.status as keyof typeof paymentStatusLabels] || payment.status}</td>
                  <td>{payment.id}</td>
                  <td>{payment.status === "VERIFIED"
                    ? <a className="btn btn-small btn-secondary" href={`/pembayaran/${encodeURIComponent(payment.id)}/struk`}>Cetak</a>
                    : payment.rejectionReason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {!isStudent && invoiceLedger.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Murid</th><th>Periode</th><th>Jatuh tempo</th><th>SPP</th><th>Diskon</th><th>Intensif</th><th>Pendaftaran</th><th>Total</th><th>Dibayar</th><th>Sisa</th><th>Status</th></tr></thead>
            <tbody>{invoiceLedger.map(invoice => (
              <tr key={invoice.id}>
                <td>{invoice.student}</td><td>{invoice.period}</td><td>{invoice.dueDate}</td>
                <td>Rp {invoice.tuition.toLocaleString("id-ID")}</td>
                <td>Rp {invoice.discount.toLocaleString("id-ID")}</td>
                <td>Rp {invoice.intensive.toLocaleString("id-ID")}</td>
                <td>Rp {invoice.registration.toLocaleString("id-ID")}</td>
                <td>Rp {invoice.total.toLocaleString("id-ID")}</td>
                <td>Rp {invoice.paid.toLocaleString("id-ID")}</td>
                <td>Rp {invoice.outstanding.toLocaleString("id-ID")}</td>
                <td>{invoice.status}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
