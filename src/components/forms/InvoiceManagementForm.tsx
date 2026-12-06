"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type StudentOption = {
  id: string;
  name: string;
  level: string;
  grade: string;
  status: string;
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function InvoiceManagementForm() {
  const router = useRouter();
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [message, setMessage] = useState("Memuat daftar murid…");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/students")
      .then(async response => {
        const result = await response.json() as { students?: StudentOption[]; error?: string };
        if (!response.ok) throw new Error(result.error || "Daftar murid tidak dapat dimuat.");
        if (active) {
          setStudents((result.students || []).filter(student => student.status !== "GRADUATED"));
          setMessage("");
        }
      })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : "Daftar murid tidak dapat dimuat.");
      });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: String(form.get("studentId") || ""),
          period: String(form.get("period") || ""),
          kind: String(form.get("kind") || ""),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Tagihan tidak berhasil dibuat.");
        return;
      }
      formElement.reset();
      setMessage("Tagihan berhasil dibuat.");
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
          <h2 className="panel-title">Buat tagihan</h2>
          <div className="panel-subtitle">Diskon keluarga dan biaya intensif dihitung sesuai aturan lama.</div>
        </div>
      </div>
      {students.length ? (
        <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
          <div className="field">
            <label htmlFor="invoiceStudent">Murid</label>
            <select id="invoiceStudent" name="studentId" required defaultValue="">
              <option value="" disabled>Pilih murid</option>
              {students.map(student => (
                <option key={student.id} value={student.id}>{student.name} · {student.level} {student.grade}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="invoicePeriod">Periode</label>
            <input id="invoicePeriod" name="period" type="month" defaultValue={currentMonth()} required />
          </div>
          <div className="field">
            <label htmlFor="invoiceKind">Jenis tagihan</label>
            <select id="invoiceKind" name="kind" defaultValue="monthly">
              <option value="monthly">SPP bulanan</option>
              <option value="registration">Biaya pendaftaran</option>
              <option value="intensive">Program intensif ujian</option>
            </select>
          </div>
          <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Membuat…" : "Buat tagihan"}</button>
            {message ? <span role="status" className="field-help">{message}</span> : null}
          </div>
        </form>
      ) : (
        <div className="empty-state"><strong>Murid belum tersedia</strong>{message || "Tambahkan murid sebelum membuat tagihan."}</div>
      )}
    </section>
  );
}
