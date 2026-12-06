"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { StudentManagementForm } from "@/components/forms/StudentManagementForm";

type StudentStatus = "Calon" | "Aktif" | "Nonaktif sementara" | "Lulus";
type StudentLevel = "SD" | "SMP";

export type StudentRosterItem = {
  id: string;
  name: string;
  parent: string;
  phone: string;
  familyName: string;
  level: StudentLevel;
  grade: string;
  program: string;
  status: string;
  joined: string;
  registrationPaid: boolean;
  shirtDelivered: boolean;
  moduleDelivered: boolean;
  intensiveEnrolled: boolean;
  username: string | null;
};

type StudentDraft = {
  name: string;
  parent: string;
  phone: string;
  level: StudentLevel;
  grade: number;
  status: StudentStatus;
  intensiveEnrolled: boolean;
  shirtDelivered: boolean;
  moduleDelivered: boolean;
};

type Props = {
  students: StudentRosterItem[];
  emptyMessage: string;
  canManage: boolean;
};

const statuses: Array<{ value: StudentStatus; label: string }> = [
  { value: "Aktif", label: "Aktif" },
  { value: "Calon", label: "Calon" },
  { value: "Nonaktif sementara", label: "Nonaktif sementara" },
  { value: "Lulus", label: "Lulus" },
];

const statusCodes: Record<StudentStatus, string> = {
  Aktif: "ACTIVE",
  Calon: "CANDIDATE",
  "Nonaktif sementara": "TEMPORARY_INACTIVE",
  Lulus: "GRADUATED",
};

const statusLabels: Record<string, StudentStatus> = {
  ACTIVE: "Aktif",
  CANDIDATE: "Calon",
  TEMPORARY_INACTIVE: "Nonaktif sementara",
  GRADUATED: "Lulus",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value));
}

function benefitStatus(delivered: boolean) {
  return delivered ? "Sudah diserahkan" : "Belum diserahkan";
}

export function StudentRosterTable({ students, emptyMessage, canManage }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<StudentRosterItem | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentRosterItem | null>(null);
  const [draft, setDraft] = useState<StudentDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  const visibleStudents = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("id-ID");
    return students.filter(student => {
      const searchable = [
        student.id,
        student.name,
        student.parent,
        student.familyName,
        student.phone,
        student.level,
        student.grade,
        student.program,
        student.username || "",
      ].join(" ").toLocaleLowerCase("id-ID");
      const matchesSearch = !search || searchable.includes(search);
      const matchesLevel = !level || student.level === level;
      const matchesStatus = !status || student.status === status;
      return matchesSearch && matchesLevel && matchesStatus;
    });
  }, [level, query, status, students]);

  function openEdit(student: StudentRosterItem) {
    setSelectedStudent(null);
    setEditingStudent(student);
    setDraft({
      name: student.name,
      parent: student.parent,
      phone: student.phone,
      level: student.level,
      grade: Number(student.grade),
      status: statusLabels[student.status] || "Calon",
      intensiveEnrolled: student.intensiveEnrolled,
      shirtDelivered: student.shirtDelivered,
      moduleDelivered: student.moduleDelivered,
    });
    setFeedback("");
  }

  async function saveStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingStudent || !draft) return;
    setSaving(true);
    setFeedback("");

    try {
      const response = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingStudent.id, ...draft }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setFeedback(result.error || "Data murid tidak berhasil diperbarui.");
        return;
      }
      setEditingStudent(null);
      setDraft(null);
      setFeedback(`Data ${editingStudent.name} berhasil diperbarui.`);
      router.refresh();
    } catch {
      setFeedback("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const gradeOptions = draft?.level === "SD" ? [4, 5, 6] : [7, 8, 9];

  return (
    <section className="panel data-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Daftar peserta</h2>
          <div className="panel-subtitle">Data pendaftar dan murid aktif dalam satu daftar. Buka detail untuk melihat pembayaran dan benefit.</div>
        </div>
        {canManage ? <StudentManagementForm /> : null}
      </div>
      {feedback ? <div className="field-help" role="status" style={{ padding: "0 20px 12px" }}>{feedback}</div> : null}
      <div className="form-grid" style={{ padding: "0 20px 16px" }}>
        <div className="field full">
          <label htmlFor="studentRosterSearch">Cari peserta</label>
          <input
            id="studentRosterSearch"
            type="search"
            value={query}
            onChange={event => setQuery(event.currentTarget.value)}
            placeholder="Nama, ID, keluarga, akun, atau nomor telepon"
          />
        </div>
        <div className="field">
          <label htmlFor="studentRosterLevel">Jenjang</label>
          <select id="studentRosterLevel" value={level} onChange={event => setLevel(event.currentTarget.value)}>
            <option value="">Semua jenjang</option>
            <option value="SD">SD</option>
            <option value="SMP">SMP</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="studentRosterStatus">Status peserta</label>
          <select id="studentRosterStatus" value={status} onChange={event => setStatus(event.currentTarget.value)}>
            <option value="">Semua status</option>
            {statuses.map(option => <option key={option.value} value={statusCodes[option.value]}>{option.label}</option>)}
          </select>
        </div>
      </div>
      <div className="table-caption">
        <strong>Peserta terdaftar</strong>
        <span>{visibleStudents.length} dari {students.length} peserta</span>
      </div>
      {visibleStudents.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Nama murid</th>
                <th scope="col">Jenjang / kelas</th>
                <th scope="col">Status</th>
                <th scope="col">Benefit</th>
                <th scope="col">Telepon</th>
                {canManage ? <th scope="col">Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {visibleStudents.map(student => (
                <tr key={student.id}>
                  <td>
                    <strong>{student.name}</strong>
                    <div className="field-help">{student.id} · {student.familyName}</div>
                  </td>
                  <td>{student.level} · {student.grade}</td>
                  <td>{statusLabels[student.status] || student.status}</td>
                  <td>
                    Kaos: {student.shirtDelivered ? "Sudah" : "Belum"}<br />
                    Modul: {student.moduleDelivered ? "Sudah" : "Belum"}
                  </td>
                  <td>{student.phone || "—"}</td>
                  {canManage ? (
                    <td>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        <button className="btn btn-secondary" type="button" onClick={() => setSelectedStudent(student)}>Detail</button>
                        <button className="btn btn-primary" type="button" onClick={() => openEdit(student)}>Edit</button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <strong>{students.length ? "Peserta tidak ditemukan" : "Belum ada peserta"}</strong>
          {students.length ? "Coba ubah kata kunci atau filter yang dipilih." : emptyMessage}
        </div>
      )}

      {selectedStudent ? (
        <div className="modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget) setSelectedStudent(null);
        }}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="studentDetailTitle">
            <div className="modal-head">
              <div>
                <h2 id="studentDetailTitle">Detail murid</h2>
                <p>{selectedStudent.id} · Terdaftar {formatDate(selectedStudent.joined)}</p>
              </div>
              <button className="modal-close" type="button" aria-label="Tutup detail" onClick={() => setSelectedStudent(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Nama murid</label><div>{selectedStudent.name}</div></div>
                <div className="field"><label>Status murid</label><div>{statusLabels[selectedStudent.status] || selectedStudent.status}</div></div>
                <div className="field"><label>Orang tua / wali</label><div>{selectedStudent.parent}</div></div>
                <div className="field"><label>Nomor WhatsApp</label><div>{selectedStudent.phone || "—"}</div></div>
                <div className="field"><label>Keluarga</label><div>{selectedStudent.familyName}</div></div>
                <div className="field"><label>Jenjang / kelas</label><div>{selectedStudent.level} · {selectedStudent.grade}</div></div>
                <div className="field"><label>Program</label><div>{selectedStudent.program}{selectedStudent.intensiveEnrolled ? " + Intensif Ujian" : ""}</div></div>
                <div className="field"><label>Akun murid</label><div>{selectedStudent.username || "Belum memiliki akun"}</div></div>
                <div className="field"><label>Pembayaran pendaftaran</label><div>{selectedStudent.registrationPaid ? "Lunas / terverifikasi" : "Belum lunas / menunggu verifikasi"}</div></div>
                <div className="field"><label>Benefit kaos</label><div>{benefitStatus(selectedStudent.shirtDelivered)}</div></div>
                <div className="field"><label>Benefit modul</label><div>{benefitStatus(selectedStudent.moduleDelivered)}</div></div>
              </div>
            </div>
            <div className="modal-foot">
              {canManage ? <button className="btn btn-primary" type="button" onClick={() => openEdit(selectedStudent)}>Edit data</button> : null}
              <button className="btn btn-secondary" type="button" onClick={() => setSelectedStudent(null)}>Tutup</button>
            </div>
          </section>
        </div>
      ) : null}

      {editingStudent && draft ? (
        <div className="modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !saving) {
            setEditingStudent(null);
            setDraft(null);
          }
        }}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="studentEditTitle">
            <div className="modal-head">
              <div>
                <h2 id="studentEditTitle">Ubah data murid</h2>
                <p>{editingStudent.id} · Status dan benefit dapat diperbarui di sini.</p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Tutup formulir edit"
                disabled={saving}
                onClick={() => {
                  setEditingStudent(null);
                  setDraft(null);
                }}
              >
                ×
              </button>
            </div>
            <form onSubmit={saveStudent}>
              <div className="modal-body form-grid">
                <div className="field">
                  <label htmlFor="editStudentName">Nama lengkap</label>
                  <input id="editStudentName" value={draft.name} onChange={event => setDraft({ ...draft, name: event.currentTarget.value })} minLength={2} maxLength={100} required />
                </div>
                <div className="field">
                  <label htmlFor="editStudentParent">Orang tua / wali</label>
                  <input id="editStudentParent" value={draft.parent} onChange={event => setDraft({ ...draft, parent: event.currentTarget.value })} minLength={2} maxLength={100} required />
                </div>
                <div className="field">
                  <label htmlFor="editStudentPhone">Nomor WhatsApp</label>
                  <input id="editStudentPhone" type="tel" value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.currentTarget.value })} maxLength={24} required />
                </div>
                <div className="field">
                  <label htmlFor="editStudentStatus">Status murid</label>
                  <select id="editStudentStatus" value={draft.status} onChange={event => setDraft({ ...draft, status: event.currentTarget.value as StudentStatus })}>
                    {statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="editStudentLevel">Jenjang</label>
                  <select
                    id="editStudentLevel"
                    value={draft.level}
                    onChange={event => {
                      const nextLevel: StudentLevel = event.currentTarget.value === "SMP" ? "SMP" : "SD";
                      setDraft({ ...draft, level: nextLevel, grade: nextLevel === "SD" ? 4 : 7 });
                    }}
                  >
                    <option value="SD">SD</option>
                    <option value="SMP">SMP</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="editStudentGrade">Kelas</label>
                  <select id="editStudentGrade" value={draft.grade} onChange={event => setDraft({ ...draft, grade: Number(event.currentTarget.value) })}>
                    {gradeOptions.map(grade => <option key={grade} value={grade}>Kelas {grade}</option>)}
                  </select>
                </div>
                <div className="field full" style={{ display: "grid", gap: 10 }}>
                  <label><input type="checkbox" checked={draft.intensiveEnrolled} onChange={event => setDraft({ ...draft, intensiveEnrolled: event.currentTarget.checked })} /> Terdaftar program intensif ujian</label>
                  <label><input type="checkbox" checked={draft.shirtDelivered} onChange={event => setDraft({ ...draft, shirtDelivered: event.currentTarget.checked })} /> Kaos sudah diserahkan</label>
                  <label><input type="checkbox" checked={draft.moduleDelivered} onChange={event => setDraft({ ...draft, moduleDelivered: event.currentTarget.checked })} /> Modul sudah diserahkan</label>
                </div>
              </div>
              <div className="modal-foot">
                {feedback && !saving ? <span role="alert" className="field-help">{feedback}</span> : null}
                <button className="btn btn-secondary" type="button" disabled={saving} onClick={() => {
                  setEditingStudent(null);
                  setDraft(null);
                }}>Batal</button>
                <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan perubahan"}</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  );
}
