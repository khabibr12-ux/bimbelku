"use client";

import { useEffect, useState, type FormEvent } from "react";

type FamilyAccount = {
  id: string;
  name: string;
  phone: string;
  students: Array<{ id: string; name: string; level: string; grade: string; status: string }>;
  user: { username: string; status: "ACTIVE" | "PENDING" | "SUSPENDED" } | null;
};
type AccountStatus = "ACTIVE" | "PENDING" | "SUSPENDED";

const statuses: Array<{ value: AccountStatus; label: string }> = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "PENDING", label: "Menunggu aktivasi" },
  { value: "SUSPENDED", label: "Ditangguhkan" },
];

function statusLabel(status?: string) {
  if (status === "ACTIVE") return "Aktif";
  if (status === "PENDING") return "Menunggu aktivasi";
  if (status === "SUSPENDED") return "Ditangguhkan";
  return "Belum ada akun";
}

export function ParentAccountManagement() {
  const [families, setFamilies] = useState<FamilyAccount[]>([]);
  const [familyId, setFamilyId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<AccountStatus>("ACTIVE");
  const [message, setMessage] = useState("Memuat data keluarga…");
  const [saving, setSaving] = useState(false);

  async function loadFamilies() {
    const response = await fetch("/api/parent-accounts");
    const result = await response.json() as { families?: FamilyAccount[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Data keluarga tidak dapat dimuat.");
    setFamilies(result.families || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    loadFamilies().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Data keluarga tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  function editAccount(family: FamilyAccount) {
    setFamilyId(family.id);
    setUsername(family.user?.username || "");
    setPassword("");
    setConfirmation("");
    setStatus(family.user?.status || "ACTIVE");
    setMessage("");
  }

  function cancelEdit() {
    setFamilyId("");
    setPassword("");
    setConfirmation("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmation) {
      setMessage("Konfirmasi kata sandi tidak sama.");
      return;
    }
    const family = families.find(item => item.id === familyId);
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/parent-accounts", {
        method: family?.user ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ familyId, username, password, status }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Akun orang tua tidak berhasil disimpan.");
      await loadFamilies();
      cancelEdit();
      setMessage("Akun keluarga tersimpan. Orang tua dapat login dengan memilih Orang Tua/Wali.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Akun orang tua tidak berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head">
        <div><h2 className="panel-title">Akun Orang Tua/Wali</h2><div className="panel-subtitle">Satu akun terhubung ke satu keluarga dan dapat memantau seluruh anak pada family ID yang sama.</div></div>
        <button className="btn btn-small" type="button" onClick={() => loadFamilies().catch(error => setMessage(error instanceof Error ? error.message : "Data keluarga tidak dapat dimuat."))}>Muat ulang</button>
      </div>
      {families.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Keluarga / kontak</th><th>Anak terhubung</th><th>Username</th><th>Status akun</th><th>Aksi</th></tr></thead>
            <tbody>{families.map(family => (
              <tr key={family.id}>
                <td>{family.name}<small>{family.phone || "Nomor kontak belum tersedia"}</small></td>
                <td>{family.students.map(student => `${student.name} (${student.level} ${student.grade})`).join(", ") || "Belum ada murid"}</td>
                <td>{family.user?.username || "—"}</td>
                <td>{statusLabel(family.user?.status)}</td>
                <td><button className="btn btn-small" type="button" disabled={!family.students.length} onClick={() => editAccount(family)}>{family.user ? "Kelola akun" : "Buat akun"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada data keluarga</strong>{message || "Tambahkan data murid untuk membuat keluarga terlebih dahulu."}</div>}
      {familyId ? (
        <form className="form-grid" style={{ padding: "18px 20px" }} onSubmit={submit}>
          <div className="field full"><strong>{families.find(family => family.id === familyId)?.user ? "Kelola akun keluarga" : "Buat akun Orang Tua/Wali"}</strong><span className="field-help">Kata sandi minimal 12 karakter. Perubahan kata sandi/status mengakhiri sesi lama.</span></div>
          <div className="field"><label htmlFor="parentAccountUsername">Username</label><input id="parentAccountUsername" value={username} onChange={event => setUsername(event.currentTarget.value)} minLength={3} maxLength={32} pattern={"[A-Za-z0-9._\\-]{3,32}"} autoComplete="off" required /></div>
          <div className="field"><label htmlFor="parentAccountStatus">Status akun</label><select id="parentAccountStatus" value={status} onChange={event => {
            const selected = statuses.find(option => option.value === event.currentTarget.value);
            if (selected) setStatus(selected.value);
          }}>{statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
          <div className="field"><label htmlFor="parentAccountPassword">Kata sandi awal / baru</label><input id="parentAccountPassword" type="password" value={password} onChange={event => setPassword(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required /></div>
          <div className="field"><label htmlFor="parentAccountConfirmation">Konfirmasi kata sandi</label><input id="parentAccountConfirmation" type="password" value={confirmation} onChange={event => setConfirmation(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required /></div>
          <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan akun"}</button>
            <button className="btn btn-small" type="button" disabled={saving} onClick={cancelEdit}>Batal</button>
            {message ? <span role="status" className="field-help">{message}</span> : null}
          </div>
        </form>
      ) : message ? <div className="empty-state" role="status">{message}</div> : null}
    </section>
  );
}
