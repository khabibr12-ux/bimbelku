"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Settings = {
  operatingDays: string[];
  openingTime: string;
  closingTime: string;
  sessionMinutes: number;
  roomCount: number;
  roomCapacity: number;
  sdWeeklyFreq: number;
  smpWeeklyFreq: number;
};
type Student = { id: string; name: string; level: "SD" | "SMP"; grade: string; status: string };
type Tutor = { id: string; name: string; level: "SD" | "SMP" };

function timeOptions(settings: Settings | null) {
  if (!settings) return [];
  const toMinutes = (time: string) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  };
  const toClock = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  const options = [];
  for (let time = toMinutes(settings.openingTime); time + settings.sessionMinutes <= toMinutes(settings.closingTime); time += 30) {
    options.push(toClock(time));
  }
  return options;
}

export function ScheduleManagementForm() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [level, setLevel] = useState<"SD" | "SMP">("SD");
  const [program, setProgram] = useState<"Reguler" | "Intensif">("Reguler");
  const [message, setMessage] = useState("Memuat data jadwal…");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all(["/api/schedules", "/api/students", "/api/tutors"].map(async endpoint => {
      const response = await fetch(endpoint);
      const result = await response.json() as { settings?: Settings; students?: Student[]; tutors?: Tutor[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Data jadwal tidak dapat dimuat.");
      return result;
    })).then(([scheduleResult, studentResult, tutorResult]) => {
      if (!active) return;
      setSettings(scheduleResult.settings || null);
      setStudents((studentResult.students || []).filter(student => student.status === "ACTIVE" || student.status === "CANDIDATE"));
      setTutors(tutorResult.tutors || []);
      setMessage("");
    }).catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Data jadwal tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  const grades = program === "Intensif" ? [level === "SD" ? "6" : "9"] : level === "SD" ? ["*", "4", "5", "6"] : ["*", "7", "8", "9"];
  const eligibleStudents = useMemo(() => students.filter(student =>
    student.level === level && (program !== "Intensif" || student.grade === (level === "SD" ? "6" : "9")),
  ), [level, program, students]);
  const eligibleTutors = tutors.filter(tutor => tutor.level === level);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    const payload = {
      title: String(form.get("title") || ""),
      level,
      grades: form.getAll("grades").map(String),
      program,
      intensiveMonths: program === "Intensif" ? form.getAll("intensiveMonths").map(Number) : [],
      day: String(form.get("day") || ""),
      start: String(form.get("start") || ""),
      room: String(form.get("room") || ""),
      tutorId: String(form.get("tutorId") || ""),
      studentIds: form.getAll("studentIds").map(String),
    };
    try {
      const response = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Jadwal tidak berhasil disimpan.");
        return;
      }
      formElement.reset();
      setLevel("SD");
      setProgram("Reguler");
      setMessage("Jadwal kelas berhasil dibuat.");
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  if (!settings) return <div className="alert" role="status">{message}</div>;
  const times = timeOptions(settings);

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head"><div><h2 className="panel-title">Buat jadwal pembelajaran</h2><div className="panel-subtitle">Durasi sesi {settings.sessionMinutes} menit · Maks. {settings.roomCapacity} murid · {settings.openingTime}–{settings.closingTime}</div></div></div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
        <div className="field"><label htmlFor="scheduleTitle">Nama kelas</label><input id="scheduleTitle" name="title" minLength={2} maxLength={100} required /></div>
        <div className="field"><label htmlFor="scheduleLevel">Jenjang</label><select id="scheduleLevel" value={level} onChange={event => setLevel(event.currentTarget.value === "SMP" ? "SMP" : "SD")}><option value="SD">SD</option><option value="SMP">SMP</option></select></div>
        <div className="field"><label htmlFor="scheduleProgram">Program</label><select id="scheduleProgram" value={program} onChange={event => setProgram(event.currentTarget.value === "Intensif" ? "Intensif" : "Reguler")}><option value="Reguler">Reguler</option><option value="Intensif">Intensif ujian</option></select></div>
        <div className="field"><label htmlFor="scheduleGrades">Kelas sekolah</label><select id="scheduleGrades" name="grades" multiple required size={Math.min(4, grades.length)}>{grades.map(grade => <option key={grade} value={grade}>{grade === "*" ? `Semua kelas ${level}` : `Kelas ${grade}`}</option>)}</select></div>
        {program === "Intensif" ? (
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>Bulan intensif</legend>
            <div className="weekday-options">{[["1", "Januari"], ["2", "Februari"], ["3", "Maret"], ["4", "April"]].map(([value, name]) => <label key={value}><input type="checkbox" name="intensiveMonths" value={value} /> {name}</label>)}</div>
          </fieldset>
        ) : null}
        <div className="field"><label htmlFor="scheduleDay">Hari</label><select id="scheduleDay" name="day" required><option value="">Pilih hari</option>{settings.operatingDays.map(day => <option key={day} value={day}>{day}</option>)}</select></div>
        <div className="field"><label htmlFor="scheduleStart">Waktu mulai</label><select id="scheduleStart" name="start" required><option value="">Pilih waktu</option>{times.map(time => <option key={time} value={time}>{time}</option>)}</select></div>
        <div className="field"><label htmlFor="scheduleRoom">Ruang</label><select id="scheduleRoom" name="room" required><option value="">Pilih ruang</option>{Array.from({ length: settings.roomCount }, (_, index) => <option key={index + 1} value={index + 1}>Ruang {index + 1}</option>)}</select></div>
        <div className="field"><label htmlFor="scheduleTutor">Tentor</label><select id="scheduleTutor" name="tutorId" required><option value="">Pilih tentor</option>{eligibleTutors.map(tutor => <option key={tutor.id} value={tutor.id}>{tutor.name}</option>)}</select></div>
        <div className="field full"><label htmlFor="scheduleStudents">Murid terdaftar</label><select id="scheduleStudents" name="studentIds" multiple size={Math.min(6, Math.max(3, eligibleStudents.length))}>{eligibleStudents.map(student => <option key={student.id} value={student.id}>{student.name} — {student.level} {student.grade}</option>)}</select><span className="field-help">Target mingguan: SD {settings.sdWeeklyFreq} sesi, SMP {settings.smpWeeklyFreq} sesi.</span></div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan jadwal"}</button>{message ? <span role="status" className="field-help">{message}</span> : null}</div>
      </form>
    </section>
  );
}
