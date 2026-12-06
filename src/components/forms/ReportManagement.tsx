"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Student = { id: string; name: string; level: string; grade: string; parent: string };
type Delivery = {
  id: string;
  studentId: string;
  period: string;
  status: string;
  preparedAt: string | null;
  sentAt: string | null;
  student: Student;
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function ReportManagement() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [period, setPeriod] = useState(currentMonth());
  const [message, setMessage] = useState("Memuat riwayat laporan…");
  const [saving, setSaving] = useState(false);

  async function load() {
    const [studentsResponse, reportsResponse] = await Promise.all([
      fetch("/api/students"),
      fetch("/api/report-deliveries"),
    ]);
    const studentsResult = await studentsResponse.json() as { students?: Student[]; error?: string };
    const reportsResult = await reportsResponse.json() as { deliveries?: Delivery[]; error?: string };
    if (!studentsResponse.ok) throw new Error(studentsResult.error || "Daftar murid tidak dapat dimuat.");
    if (!reportsResponse.ok) throw new Error(reportsResult.error || "Riwayat laporan tidak dapat dimuat.");
    setStudents(studentsResult.students || []);
    setDeliveries(reportsResult.deliveries || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    load().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Riwayat laporan tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/report-deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: String(form.get("studentId") || ""), period }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Laporan tidak dapat disiapkan.");
        return;
      }
      await load();
      setMessage("Laporan disiapkan. Anda dapat membuka pratinjau cetak.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  async function markSent(deliveryId: string) {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/report-deliveries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryId }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Status pengiriman tidak dapat diperbarui.");
        return;
      }
      await load();
      setMessage("Laporan ditandai telah dikirim.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head"><div><h2 className="panel-title">Laporan perkembangan murid</h2><div className="panel-subtitle">Pratinjau dapat dicetak atau disimpan ke PDF oleh browser.</div></div></div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={prepare}>
        <div className="field"><label htmlFor="reportStudent">Murid</label><select id="reportStudent" name="studentId" required defaultValue=""><option value="" disabled>Pilih murid</option>{students.map(student => <option key={student.id} value={student.id}>{student.name} · {student.level} {student.grade}</option>)}</select></div>
        <div className="field"><label htmlFor="reportPeriod">Periode laporan</label><input id="reportPeriod" type="month" value={period} onChange={event => setPeriod(event.currentTarget.value)} required /></div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}><button className="btn btn-primary" type="submit" disabled={saving || !students.length}>{saving ? "Menyiapkan…" : "Siapkan laporan"}</button>{message ? <span role="status" className="field-help">{message}</span> : null}</div>
      </form>
      {deliveries.length ? (
        <div className="table-wrap">
          <table><thead><tr><th>Murid</th><th>Periode</th><th>Disiapkan</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>{deliveries.map(delivery => <tr key={delivery.id}>
              <td>{delivery.student.name}</td>
              <td>{delivery.period}</td>
              <td>{delivery.preparedAt ? new Date(delivery.preparedAt).toLocaleDateString("id-ID") : "—"}</td>
              <td>{delivery.status === "sent" ? "Terkirim" : "Disiapkan"}</td>
              <td><div className="table-actions"><Link className="btn btn-small" href={`/reports/print?studentId=${encodeURIComponent(delivery.studentId)}&period=${encodeURIComponent(delivery.period)}`} target="_blank">Pratinjau / PDF</Link>{delivery.status !== "sent" ? <button className="btn btn-small btn-primary" type="button" disabled={saving} onClick={() => markSent(delivery.id)}>Tandai terkirim</button> : null}</div></td>
            </tr>)}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada laporan disiapkan</strong>{message || "Siapkan laporan untuk murid dan periode yang dipilih."}</div>}
    </section>
  );
}
