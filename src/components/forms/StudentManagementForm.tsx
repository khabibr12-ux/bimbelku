"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function StudentManagementForm() {
  const router = useRouter();
  const [level, setLevel] = useState<"SD" | "SMP">("SD");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    const payload = {
      name: String(form.get("name") || ""),
      parent: String(form.get("parent") || ""),
      phone: String(form.get("phone") || ""),
      level,
      grade: Number(form.get("grade")),
      familyId: String(form.get("familyId") || ""),
      program: String(form.get("program") || "Reguler"),
      status: String(form.get("status") || "Calon"),
      shirtDelivered: form.get("shirtDelivered") === "on",
      moduleDelivered: form.get("moduleDelivered") === "on",
    };

    try {
      const response = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Data murid tidak berhasil disimpan.");
        return;
      }
      formElement.reset();
      setLevel("SD");
      setMessage("Murid berhasil ditambahkan.");
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        className="btn btn-primary"
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => {
          setMessage("");
          setIsOpen(true);
        }}
      >
        Tambah peserta
      </button>
      {isOpen ? (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) setIsOpen(false);
          }}
        >
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="studentCreateTitle">
            <div className="modal-head">
              <div>
                <h2 id="studentCreateTitle">Tambah peserta</h2>
                <p>Data keluarga dengan ID yang sama menerima diskon saudara sesuai aturan tagihan.</p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Tutup formulir"
                onClick={() => setIsOpen(false)}
                disabled={saving}
              >
                ×
              </button>
            </div>
            <form id="studentRegistrationForm" onSubmit={submit}>
              <div className="modal-body form-grid">
                <div className="field">
                  <label htmlFor="studentName">Nama lengkap</label>
                  <input id="studentName" name="name" minLength={2} maxLength={100} required />
                </div>
                <div className="field">
                  <label htmlFor="studentParent">Nama orang tua / wali</label>
                  <input id="studentParent" name="parent" minLength={2} maxLength={100} required />
                </div>
                <div className="field">
                  <label htmlFor="studentPhone">Nomor WhatsApp</label>
                  <input id="studentPhone" name="phone" type="tel" maxLength={24} required />
                </div>
                <div className="field">
                  <label htmlFor="studentFamily">ID keluarga (opsional)</label>
                  <input id="studentFamily" name="familyId" maxLength={100} placeholder="Gunakan ID yang sama untuk saudara" />
                </div>
                <div className="field">
                  <label htmlFor="studentLevel">Jenjang</label>
                  <select id="studentLevel" value={level} onChange={event => setLevel(event.currentTarget.value === "SMP" ? "SMP" : "SD")}>
                    <option value="SD">SD</option>
                    <option value="SMP">SMP</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="studentGrade">Kelas</label>
                  <select id="studentGrade" name="grade" required>
                    {(level === "SD" ? [4, 5, 6] : [7, 8, 9]).map(grade => <option key={grade} value={grade}>Kelas {grade}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="studentProgram">Program</label>
                  <select id="studentProgram" name="program">
                    <option value="Reguler">Reguler</option>
                    <option value="Intensif Ujian">Reguler + Intensif Ujian</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="studentStatus">Status murid</label>
                  <select id="studentStatus" name="status">
                    <option value="Calon">Calon</option>
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif sementara">Nonaktif sementara</option>
                    <option value="Lulus">Lulus</option>
                  </select>
                </div>
                <div className="field full" style={{ display: "flex", gap: 18 }}>
                  <label><input type="checkbox" name="shirtDelivered" /> Kaos sudah diserahkan</label>
                  <label><input type="checkbox" name="moduleDelivered" /> Modul sudah diserahkan</label>
                </div>
              </div>
              <div className="modal-foot">
                {message ? <span role="status" className="field-help">{message}</span> : null}
                <button className="btn btn-secondary" type="button" onClick={() => setIsOpen(false)} disabled={saving}>Tutup</button>
                <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan peserta"}</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
