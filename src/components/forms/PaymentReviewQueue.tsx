"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  title?: string;
  payments: Array<{ id: string; label: string; proofName: string | null; proofAvailable: boolean }>;
};

export function PaymentReviewQueue({ title = "Pembayaran menunggu verifikasi", payments }: Props) {
  const router = useRouter();
  const [savingId, setSavingId] = useState("");
  const [message, setMessage] = useState("");

  async function review(paymentId: string, approved: boolean) {
    const reason = approved ? "" : window.prompt("Masukkan alasan penolakan pembayaran:")?.trim();
    if (!approved && !reason) return;
    setSavingId(paymentId);
    setMessage("");
    try {
      const response = await fetch("/api/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, approved, reason: reason || "" }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Verifikasi pembayaran gagal.");
        return;
      }
      setMessage(approved ? "Pembayaran diverifikasi dan saldo tagihan diperbarui." : "Pembayaran ditolak; saldo tagihan tidak berubah.");
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSavingId("");
    }
  }

  if (!payments.length) return null;

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{title}</h2>
          <div className="panel-subtitle">Periksa nominal dan bukti sebelum menyetujui transaksi.</div>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Pembayaran</th><th>ID</th><th>Bukti transfer</th><th>Aksi</th></tr></thead>
          <tbody>
            {payments.map(payment => (
              <tr key={payment.id}>
                <td>{payment.label}</td>
                <td>{payment.id}</td>
                <td>
                  {payment.proofAvailable
                    ? <a href={`/api/payments/${encodeURIComponent(payment.id)}/proof`} target="_blank" rel="noreferrer">{payment.proofName || "Unduh bukti"}</a>
                    : payment.proofName || "Tidak ada file bukti"}
                </td>
                <td>
                  <div className="table-actions">
                    <button className="btn btn-small btn-primary" type="button" disabled={Boolean(savingId)} onClick={() => review(payment.id, true)}>Verifikasi</button>
                    <button className="btn btn-small btn-danger" type="button" disabled={Boolean(savingId)} onClick={() => review(payment.id, false)}>Tolak</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {message ? <p className="field-help" role="status" style={{ padding: "0 20px 16px" }}>{message}</p> : null}
    </section>
  );
}
