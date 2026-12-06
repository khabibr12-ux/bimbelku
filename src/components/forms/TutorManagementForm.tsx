"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function TutorManagementForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/tutors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") || ""),
          level: String(form.get("level") || ""),
          phone: String(form.get("phone") || ""),
          competency: String(form.get("competency") || ""),
          isSubstitute: form.get("isSubstitute") === "on",
          ...(form.get("username") ? { username: String(form.get("username")) } : {}),
          ...(form.get("password") ? { password: String(form.get("password")) } : {}),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Data tentor tidak berhasil disimpan.");
        return;
      }
      formElement.reset();
      setMessage("Data tentor berhasil ditambahkan.");
      window.dispatchEvent(new Event("bimbel:tutors-updated"));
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
          <h2 className="panel-title">Tambah tentor dan akun login</h2>
          <div className="panel-subtitle">Setiap tentor mendapat akun masing-masing untuk masuk sebagai Tentor dan melihat jadwal yang ditugaskan.</div>
        </div>
      </div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
        <div className="field">
          <label htmlFor="tutorName">Nama tentor</label>
          <input id="tutorName" name="name" minLength={2} maxLength={100} required />
        </div>
        <div className="field">
          <label htmlFor="tutorLevel">Jenjang</label>
          <select id="tutorLevel" name="level" defaultValue="SD">
            <option value="SD">SD</option>
            <option value="SMP">SMP</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="tutorPhone">Nomor WhatsApp</label>
          <input id="tutorPhone" name="phone" type="tel" maxLength={24} required />
        </div>
        <div className="field">
          <label htmlFor="tutorCompetency">Kompetensi</label>
          <input id="tutorCompetency" name="competency" minLength={2} maxLength={200} required />
        </div>
        <div className="field">
          <label htmlFor="tutorUsername">Username login</label>
          <input id="tutorUsername" name="username" minLength={3} maxLength={32} pattern={"[A-Za-z0-9._\\-]{3,32}"} autoComplete="off" required />
        </div>
        <div className="field">
          <label htmlFor="tutorPassword">Kata sandi awal</label>
          <input id="tutorPassword" name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required />
        </div>
        <div className="field full"><span className="field-help">Username harus unik. Kata sandi minimal 12 karakter dan disimpan dalam bentuk hash.</span></div>
        <div className="field full">
          <label><input type="checkbox" name="isSubstitute" /> Tentor pengganti</label>
        </div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan tentor"}</button>
          {message ? <span role="status" className="field-help">{message}</span> : null}
        </div>
      </form>
    </section>
  );
}
