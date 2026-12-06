"use client";

import { useEffect, useState, type FormEvent } from "react";

type TutorAccountStatus = "ACTIVE" | "PENDING" | "SUSPENDED";
type TutorAccountRow = {
  id: string;
  name: string;
  level: string;
  user: { username: string; status: TutorAccountStatus } | null;
};

const accountStatuses: Array<{ value: TutorAccountStatus; label: string }> = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "PENDING", label: "Menunggu aktivasi" },
  { value: "SUSPENDED", label: "Ditangguhkan" },
];

function accountStatus(status: string) {
  if (status === "ACTIVE") return "Aktif";
  if (status === "PENDING") return "Menunggu aktivasi";
  if (status === "SUSPENDED") return "Ditangguhkan";
  return "Belum ada akun";
}

export function TutorAccountManagement() {
  const [tutors, setTutors] = useState<TutorAccountRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<TutorAccountStatus>("ACTIVE");
  const [message, setMessage] = useState("Memuat akun tentor…");
  const [saving, setSaving] = useState(false);

  async function loadTutors() {
    const response = await fetch("/api/tutors");
    const result = await response.json() as { tutors?: TutorAccountRow[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Daftar tentor tidak dapat dimuat.");
    setTutors(result.tutors || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    const refresh = () => loadTutors().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Daftar tentor tidak dapat dimuat.");
    });
    void refresh();
    window.addEventListener("bimbel:tutors-updated", refresh);
    return () => {
      active = false;
      window.removeEventListener("bimbel:tutors-updated", refresh);
    };
  }, []);

  function openAccount(tutor: TutorAccountRow) {
    setSelectedId(tutor.id);
    setUsername(tutor.user?.username || "");
    setPassword("");
    setConfirmation("");
    setStatus(tutor.user?.status || "ACTIVE");
    setMessage("");
  }

  function closeAccount() {
    setSelectedId("");
    setPassword("");
    setConfirmation("");
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmation) {
      setMessage("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/tutors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorId: selectedId, username, password, status }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Akun tentor tidak berhasil disimpan.");
      await loadTutors();
      closeAccount();
      setMessage("Akun tentor berhasil disimpan. Sampaikan username dan kata sandi baru kepada tentor secara aman.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Akun tentor tidak berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head">
        <div><h2 className="panel-title">Akun login tentor</h2><div className="panel-subtitle">Setiap akun terhubung ke satu profil tentor. Tentor masuk dengan peran Tentor dan hanya melihat jadwal penugasannya.</div></div>
        <button className="btn btn-small" type="button" onClick={() => loadTutors().catch(error => setMessage(error instanceof Error ? error.message : "Daftar tentor tidak dapat dimuat."))}>Muat ulang</button>
      </div>
      {tutors.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tentor</th><th>Username</th><th>Status akun</th><th>Aksi</th></tr></thead>
            <tbody>{tutors.map(tutor => (
              <tr key={tutor.id}>
                <td>{tutor.name}<small>{tutor.level} · {tutor.id}</small></td>
                <td>{tutor.user?.username || "—"}</td>
                <td>{accountStatus(tutor.user?.status || "")}</td>
                <td><button className="btn btn-small" type="button" onClick={() => openAccount(tutor)}>{tutor.user ? "Kelola akun" : "Buat akun"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada data tentor</strong>{message || "Tambahkan profil tentor terlebih dahulu."}</div>}
      {selectedId ? (
        <form className="form-grid" style={{ padding: "18px 20px" }} onSubmit={saveAccount}>
          <div className="field full"><strong>{tutors.find(tutor => tutor.id === selectedId)?.user ? "Ubah username, kata sandi, atau status" : "Buat akun untuk tentor"}</strong><span className="field-help">Kata sandi harus minimal 12 karakter. Kata sandi lama tidak pernah ditampilkan.</span></div>
          <div className="field"><label htmlFor="managedTutorUsername">Username</label><input id="managedTutorUsername" value={username} onChange={event => setUsername(event.currentTarget.value)} minLength={3} maxLength={32} pattern={"[A-Za-z0-9._\\-]{3,32}"} autoComplete="off" required /></div>
          <div className="field"><label htmlFor="managedTutorStatus">Status akun</label><select id="managedTutorStatus" value={status} onChange={event => {
            const selected = accountStatuses.find(option => option.value === event.currentTarget.value);
            if (selected) setStatus(selected.value);
          }}>{accountStatuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
          <div className="field"><label htmlFor="managedTutorPassword">Kata sandi baru</label><input id="managedTutorPassword" type="password" value={password} onChange={event => setPassword(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required /></div>
          <div className="field"><label htmlFor="managedTutorConfirmation">Konfirmasi kata sandi</label><input id="managedTutorConfirmation" type="password" value={confirmation} onChange={event => setConfirmation(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required /></div>
          <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan akun"}</button>
            <button className="btn btn-small" type="button" disabled={saving} onClick={closeAccount}>Batal</button>
            {message ? <span role="status" className="field-help">{message}</span> : null}
          </div>
        </form>
      ) : message ? <div className="empty-state" role="status">{message}</div> : null}
    </section>
  );
}
