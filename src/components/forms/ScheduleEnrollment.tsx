"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Schedule = {
  id: string;
  title: string;
  day: string;
  start: string;
  end: string;
  room: string;
  program: string;
  tutor: { name: string };
  students: Array<{ studentId: string }>;
};

export function ScheduleEnrollment() {
  const router = useRouter();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [message, setMessage] = useState("Memuat kelas yang tersedia…");
  const [joining, setJoining] = useState("");

  async function load() {
    const response = await fetch("/api/student/schedules");
    const result = await response.json() as { schedules?: Schedule[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Daftar kelas tidak dapat dimuat.");
    setSchedules(result.schedules || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    load().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Daftar kelas tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  async function join(scheduleId: string) {
    setJoining(scheduleId);
    setMessage("");
    try {
      const response = await fetch("/api/student/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduleId }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Tidak dapat bergabung ke kelas.");
        return;
      }
      setMessage("Anda berhasil bergabung ke kelas.");
      await load();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setJoining("");
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head"><div><h2 className="panel-title">Kelas yang tersedia</h2><div className="panel-subtitle">Kelas disaring berdasarkan jenjang dan tingkat sekolah akun Anda.</div></div></div>
      {schedules.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kelas</th><th>Jadwal</th><th>Ruang</th><th>Tentor</th><th>Kuota terisi</th><th>Aksi</th></tr></thead>
            <tbody>{schedules.map(schedule => (
              <tr key={schedule.id}>
                <td>{schedule.title}{schedule.program === "Intensif" ? " · Intensif" : ""}</td>
                <td>{schedule.day} · {schedule.start}–{schedule.end}</td>
                <td>{schedule.room}</td>
                <td>{schedule.tutor.name}</td>
                <td>{schedule.students.length}</td>
                <td><button className="btn btn-small btn-primary" type="button" disabled={Boolean(joining)} onClick={() => join(schedule.id)}>{joining === schedule.id ? "Memproses…" : "Gabung kelas"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada kelas yang dapat diikuti</strong>{message || "Semua kelas yang sesuai sudah diikuti atau belum tersedia."}</div>}
      {schedules.length && message ? <div className="empty-state" role="status">{message}</div> : null}
    </section>
  );
}
