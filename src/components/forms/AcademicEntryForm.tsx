"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Props = { kind: "attendance" | "tryout" };
type StudentOption = { id: string; name: string; level: string; grade: string };
type ScheduleOption = {
  id: string;
  title: string;
  day: string;
  start: string;
  end: string;
  students?: Array<{ studentId: string; student?: StudentOption }>;
  makeUps?: Array<{ studentId: string; date: string; student?: StudentOption }>;
};
type MakeUpOption = {
  scheduleId: string;
  title: string;
  day: string;
  start: string;
  date: string;
  occupied: number;
  capacity: number;
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function AcademicEntryForm({ kind }: Props) {
  const router = useRouter();
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [scheduleId, setScheduleId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(today());
  const [attendanceStatus, setAttendanceStatus] = useState("Hadir");
  const [makeUpOptions, setMakeUpOptions] = useState<MakeUpOption[]>([]);
  const [makeUpScheduleId, setMakeUpScheduleId] = useState("");
  const [message, setMessage] = useState("Memuat data…");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const endpoints = kind === "attendance" ? ["/api/students", "/api/schedules"] : ["/api/students"];
    Promise.all(endpoints.map(async endpoint => {
      const response = await fetch(endpoint);
      const result = await response.json() as { students?: StudentOption[]; schedules?: ScheduleOption[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Data tidak dapat dimuat.");
      return result;
    })).then(results => {
      if (!active) return;
      setStudents(results[0].students || []);
      if (kind === "attendance") setSchedules(results[1].schedules || []);
      setMessage("");
    }).catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Data tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, [kind]);

  const selectedSchedule = schedules.find(schedule => schedule.id === scheduleId);
  const enrolledIds = selectedSchedule?.students?.map(item => item.studentId) || [];
  const makeUpIds = selectedSchedule?.makeUps
    ?.filter(item => item.date.slice(0, 10) === attendanceDate)
    .map(item => item.studentId) || [];
  const availableStudents = kind === "attendance"
    ? students.filter(student => enrolledIds.includes(student.id) || makeUpIds.includes(student.id))
    : students;

  useEffect(() => {
    if (kind !== "attendance" || attendanceStatus !== "Izin" || !scheduleId || !studentId || !attendanceDate) {
      setMakeUpOptions([]);
      setMakeUpScheduleId("");
      return;
    }
    let active = true;
    const params = new URLSearchParams({
      mode: "make-up-options",
      studentId,
      scheduleId,
      date: attendanceDate,
    });
    fetch(`/api/attendance?${params}`)
      .then(async response => {
        const result = await response.json() as { candidates?: MakeUpOption[]; error?: string };
        if (!response.ok) throw new Error(result.error || "Kelas pengganti tidak dapat dimuat.");
        if (active) setMakeUpOptions(result.candidates || []);
      })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : "Kelas pengganti tidak dapat dimuat.");
      });
    return () => { active = false; };
  }, [attendanceDate, attendanceStatus, kind, scheduleId, studentId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    const payload = kind === "attendance"
      ? {
          scheduleId: String(form.get("scheduleId") || ""),
          studentId: String(form.get("studentId") || ""),
          date: String(form.get("date") || ""),
          status: String(form.get("status") || ""),
          makeUpScheduleId: String(form.get("makeUpScheduleId") || "") || undefined,
          note: String(form.get("note") || ""),
        }
      : {
          studentId: String(form.get("studentId") || ""),
          period: String(form.get("period") || ""),
          subject: String(form.get("subject") || ""),
          score: Number(form.get("score")),
          note: String(form.get("note") || ""),
        };
    try {
      const response = await fetch(kind === "attendance" ? "/api/attendance" : "/api/tryouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Data tidak berhasil disimpan.");
        return;
      }
      formElement.reset();
      if (kind === "attendance") {
        setScheduleId("");
        setStudentId("");
        setAttendanceStatus("Hadir");
        setMakeUpScheduleId("");
      }
      setMessage(kind === "attendance" ? "Absensi berhasil dicatat." : "Nilai berhasil dicatat.");
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const title = kind === "attendance" ? "Catat absensi" : "Catat nilai tryout";
  const isReady = kind === "attendance" ? schedules.length > 0 && students.length > 0 : students.length > 0;

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{title}</h2>
          <div className="panel-subtitle">Akses tentor dibatasi pada murid dan jadwal yang ditugaskan.</div>
        </div>
      </div>
      {isReady ? (
        <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
          {kind === "attendance" ? (
            <>
              <div className="field">
                <label htmlFor="attendanceSchedule">Jadwal</label>
                <select id="attendanceSchedule" name="scheduleId" value={scheduleId} onChange={event => setScheduleId(event.currentTarget.value)} required>
                  <option value="">Pilih jadwal</option>
                  {schedules.map(schedule => <option key={schedule.id} value={schedule.id}>{schedule.title} · {schedule.day} {schedule.start}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="attendanceStudent">Murid</label>
                <select key={scheduleId} id="attendanceStudent" name="studentId" value={studentId} onChange={event => setStudentId(event.currentTarget.value)} required disabled={!availableStudents.length}>
                  <option value="">Pilih murid</option>
                  {availableStudents.map(student => <option key={student.id} value={student.id}>{student.name} · {student.level} {student.grade}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="attendanceDate">Tanggal</label>
                <input id="attendanceDate" name="date" type="date" value={attendanceDate} onChange={event => setAttendanceDate(event.currentTarget.value)} required />
              </div>
              <div className="field">
                <label htmlFor="attendanceStatus">Status kehadiran</label>
                <select id="attendanceStatus" name="status" value={attendanceStatus} onChange={event => setAttendanceStatus(event.currentTarget.value)}>
                  <option value="Hadir">Hadir</option>
                  <option value="Izin">Izin</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Alfa">Alfa</option>
                </select>
              </div>
              {attendanceStatus === "Izin" ? (
                <div className="field full">
                  <label htmlFor="makeUpSchedule">Kelas pengganti (opsional)</label>
                  <select id="makeUpSchedule" name="makeUpScheduleId" value={makeUpScheduleId} onChange={event => setMakeUpScheduleId(event.currentTarget.value)}>
                    <option value="">Catat izin tanpa kelas pengganti</option>
                    {makeUpOptions.map(option => (
                      <option key={option.scheduleId} value={option.scheduleId}>
                        {option.day} {option.start} · {option.title} · {option.date} · {option.occupied}/{option.capacity} murid
                      </option>
                    ))}
                  </select>
                  <span className="field-help">Kelas tersedia hanya pada jenjang dan minggu yang sama, sesudah tanggal izin, dan masih memiliki kapasitas.</span>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="field">
                <label htmlFor="tryoutStudent">Murid</label>
                <select id="tryoutStudent" name="studentId" required defaultValue="">
                  <option value="" disabled>Pilih murid</option>
                  {students.map(student => <option key={student.id} value={student.id}>{student.name} · {student.level} {student.grade}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tryoutPeriod">Periode</label>
                <input id="tryoutPeriod" name="period" type="month" defaultValue={currentMonth()} required />
              </div>
              <div className="field">
                <label htmlFor="tryoutSubject">Mata pelajaran</label>
                <input id="tryoutSubject" name="subject" minLength={2} maxLength={100} required />
              </div>
              <div className="field">
                <label htmlFor="tryoutScore">Nilai (0–100)</label>
                <input id="tryoutScore" name="score" type="number" min="0" max="100" step="1" required />
              </div>
            </>
          )}
          <div className="field full">
            <label htmlFor={`${kind}Note`}>Catatan (opsional)</label>
            <textarea id={`${kind}Note`} name="note" maxLength={500} />
          </div>
          <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan"}</button>
            {message ? <span role="status" className="field-help">{message}</span> : null}
          </div>
        </form>
      ) : (
        <div className="empty-state"><strong>Data belum tersedia</strong>{message || (kind === "attendance" ? "Pastikan ada jadwal dengan murid terdaftar." : "Tambahkan murid sebelum mencatat nilai.")}</div>
      )}
    </section>
  );
}
