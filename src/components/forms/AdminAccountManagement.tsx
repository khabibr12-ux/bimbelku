"use client";

import { useEffect, useState, type FormEvent } from "react";

type AdminAccount = {
  id: string;
  username: string;
  status: "ACTIVE" | "PENDING" | "SUSPENDED";
  createdAt: string;
};
type AccountStatus = AdminAccount["status"];

const statuses: Array<{ value: AccountStatus; label: string }> = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "PENDING", label: "Menunggu aktivasi" },
  { value: "SUSPENDED", label: "Ditangguhkan" },
];

export function AdminAccountManagement() {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<AccountStatus>("ACTIVE");
  const [message, setMessage] = useState("Memuat akun Admin…");
  const [saving, setSaving] = useState(false);

  async function load() {
    const response = await fetch("/api/admin-accounts");
    const result = await response.json() as { accounts?: AdminAccount[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Daftar akun Admin tidak dapat dimuat.");
    setAccounts(result.accounts || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    load().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Daftar akun Admin tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  function edit(account: AdminAccount) {
    setSelectedId(account.id);
    setUsername(account.username);
    setPassword("");
    setStatus(account.status);
    setMessage("");
  }

  function cancel() {
    setSelectedId("");
    setUsername("");
    setPassword("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isEdit = Boolean(selectedId);
    if (!isEdit && password.length < 12) {
      setMessage("Kata sandi minimal 12 karakter.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin-accounts", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: selectedId } : {}),
          username,
          ...(password ? { password } : {}),
          status,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Akun Admin tidak berhasil disimpan.");
      await load();
      cancel();
      setMessage(isEdit ? "Akun Admin berhasil diperbarui." : "Akun Admin berhasil dibuat.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Akun Admin tidak berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(account: AdminAccount) {
    if (!window.confirm(`Hapus akun Admin "${account.username}"? Akun ini tidak dapat login lagi.`)) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin-accounts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: account.id }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Akun Admin tidak berhasil dihapus.");
      await load();
      setMessage("Akun Admin dihapus; catatan audit tetap dipertahankan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Akun Admin tidak berhasil dihapus.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head"><div><h2 className="panel-title">Manajemen akun Admin</h2><div className="panel-subtitle">Khusus Super Admin. Penghapusan akun mempertahankan riwayat audit.</div></div></div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
        <div className="field"><label htmlFor="adminAccountUsername">Username</label><input id="adminAccountUsername" value={username} onChange={event => setUsername(event.currentTarget.value)} minLength={3} maxLength={32} pattern={"[A-Za-z0-9._\\-]{3,32}"} autoComplete="off" required /></div>
        <div className="field"><label htmlFor="adminAccountStatus">Status akun</label><select id="adminAccountStatus" value={status} onChange={event => {
          const selected = statuses.find(option => option.value === event.currentTarget.value);
          if (selected) setStatus(selected.value);
        }}>{statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
        <div className="field full"><label htmlFor="adminAccountPassword">{selectedId ? "Kata sandi baru (opsional)" : "Kata sandi awal"}</label><input id="adminAccountPassword" type="password" value={password} onChange={event => setPassword(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required={!selectedId} /><span className="field-help">Kata sandi minimal 12 karakter. Saat memperbarui akun, kosongkan untuk mempertahankan kata sandi.</span></div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : selectedId ? "Simpan perubahan" : "Buat akun Admin"}</button>
          {selectedId ? <button className="btn btn-small" type="button" disabled={saving} onClick={cancel}>Batal</button> : null}
          {message ? <span role="status" className="field-help">{message}</span> : null}
        </div>
      </form>
      {accounts.length ? (
        <div className="table-wrap">
          <table><thead><tr><th>Username</th><th>Status</th><th>Dibuat</th><th>Aksi</th></tr></thead>
            <tbody>{accounts.map(account => (
              <tr key={account.id}>
                <td>{account.username}</td><td>{statuses.find(option => option.value === account.status)?.label || account.status}</td>
                <td>{new Date(account.createdAt).toLocaleDateString("id-ID")}</td>
                <td><div className="table-actions"><button className="btn btn-small" type="button" disabled={saving} onClick={() => edit(account)}>Ubah</button><button className="btn btn-small btn-danger" type="button" disabled={saving} onClick={() => remove(account)}>Hapus</button></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada akun Admin</strong>{message || "Buat akun Admin untuk pengelolaan operasional."}</div>}
    </section>
  );
}
