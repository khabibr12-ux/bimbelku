"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ScheduleOption = { id: string; title: string; day: string; start: string; tutorId: string };
type TutorOption = { id: string; name: string; competency: string; phone: string };
type Substitution = {
  id: string;
  status: string;
  schedule: ScheduleOption;
  originalTutor: TutorOption;
  candidate: TutorOption;
};

export function TutorSubstitutionManagement() {
  const router = useRouter();
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [substitutions, setSubstitutions] = useState<Substitution[]>([]);
  const [candidates, setCandidates] = useState<TutorOption[]>([]);
  const [scheduleId, setScheduleId] = useState("");
  const [candidateTutorId, setCandidateTutorId] = useState("");
  const [message, setMessage] = useState("Memuat permintaan pengganti…");
  const [saving, setSaving] = useState(false);

  async function load() {
    const response = await fetch("/api/tutor-substitutions");
    const result = await response.json() as { schedules?: ScheduleOption[]; substitutions?: Substitution[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Data permintaan tidak dapat dimuat.");
    setSchedules(result.schedules || []);
    setSubstitutions(result.substitutions || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    load().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Data permintaan tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!scheduleId) {
      setCandidates([]);
      setCandidateTutorId("");
      return;
    }
    let active = true;
    fetch(`/api/tutor-substitutions?scheduleId=${encodeURIComponent(scheduleId)}`)
      .then(async response => {
        const result = await response.json() as { candidates?: TutorOption[]; error?: string };
        if (!response.ok) throw new Error(result.error || "Calon tentor tidak dapat dimuat.");
        if (active) {
          setCandidates(result.candidates || []);
          setCandidateTutorId("");
        }
      })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : "Calon tentor tidak dapat dimuat.");
      });
    return () => { active = false; };
  }, [scheduleId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/tutor-substitutions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduleId, candidateTutorId }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Permintaan pengganti gagal disimpan.");
      setScheduleId("");
      setCandidateTutorId("");
      await load();
      router.refresh();
      setMessage("Permintaan pengganti tercatat. Jadwal dan honor berubah setelah permintaan diterima.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Permintaan pengganti gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function decide(id: string, decision: "accepted" | "rejected") {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/tutor-substitutions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, decision }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Permintaan tidak dapat diproses.");
      await load();
      router.refresh();
      setMessage(decision === "accepted" ? "Penggantian tentor dan riwayat jadwal berhasil diperbarui." : "Penolakan permintaan berhasil dicatat.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Permintaan tidak dapat diproses.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head"><div><h2 className="panel-title">Tentor pengganti</h2><div className="panel-subtitle">Konfirmasi pengganti memperbarui penugasan jadwal, honor, dan riwayat audit.</div></div></div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
        <div className="field">
          <label htmlFor="substitutionSchedule">Jadwal</label>
          <select id="substitutionSchedule" value={scheduleId} onChange={event => setScheduleId(event.currentTarget.value)} required>
            <option value="">Pilih jadwal</option>
            {schedules.map(schedule => <option key={schedule.id} value={schedule.id}>{schedule.title} · {schedule.day} {schedule.start}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="substitutionTutor">Calon tentor</label>
          <select id="substitutionTutor" value={candidateTutorId} onChange={event => setCandidateTutorId(event.currentTarget.value)} required disabled={!candidates.length}>
            <option value="">Pilih tentor sesuai kompetensi dan waktu</option>
            {candidates.map(tutor => <option key={tutor.id} value={tutor.id}>{tutor.name} · {tutor.competency}</option>)}
          </select>
        </div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="btn btn-primary" type="submit" disabled={saving || !candidates.length}>{saving ? "Menyimpan…" : "Catat permintaan"}</button>
          {message ? <span role="status" className="field-help">{message}</span> : null}
        </div>
      </form>
      {substitutions.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Jadwal</th><th>Tentor utama</th><th>Calon pengganti</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>{substitutions.map(item => {
              const phone = item.candidate.phone.replace(/\D/g, "").replace(/^0/, "62");
              const messageText = `Halo ${item.candidate.name}, mohon konfirmasi penggantian sesi ${item.schedule.title} pada ${item.schedule.day} ${item.schedule.start}.`;
              return (
                <tr key={item.id}>
                  <td>{item.schedule.title}<small>{item.schedule.day} {item.schedule.start}</small></td>
                  <td>{item.originalTutor.name}</td>
                  <td>{item.candidate.name}</td>
                  <td>{item.status === "pending" ? "Menunggu konfirmasi" : item.status === "accepted" ? "Diterima" : "Ditolak"}</td>
                  <td>{item.status === "pending" ? (
                    <div className="table-actions">
                      <a className="btn btn-small" href={`https://wa.me/${phone}?text=${encodeURIComponent(messageText)}`} target="_blank" rel="noopener noreferrer">Siapkan WhatsApp</a>
                      <button className="btn btn-small btn-primary" type="button" disabled={saving} onClick={() => decide(item.id, "accepted")}>Diterima</button>
                      <button className="btn btn-small btn-danger" type="button" disabled={saving} onClick={() => decide(item.id, "rejected")}>Ditolak</button>
                    </div>
                  ) : "—"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada permintaan</strong>Permintaan pengganti baru akan tampil di sini.</div>}
    </section>
  );
}
