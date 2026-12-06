"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Announcement = {
  id: string;
  title: string;
  body: string;
  published: boolean;
  expiresAt: string | null;
  createdAt: string;
};

export function AnnouncementManagementForm() {
  const router = useRouter();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [message, setMessage] = useState("Memuat pengumuman…");
  const [saving, setSaving] = useState(false);

  async function load() {
    const response = await fetch("/api/announcements");
    const result = await response.json() as { announcements?: Announcement[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Daftar pengumuman tidak dapat dimuat.");
    setAnnouncements(result.announcements || []);
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    load().catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : "Daftar pengumuman tidak dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: String(form.get("title") || ""),
          body: String(form.get("body") || ""),
          expiresOn: String(form.get("expiresOn") || ""),
          published: form.get("published") === "on",
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Pengumuman tidak berhasil disimpan.");
      formElement.reset();
      await load();
      router.refresh();
      setMessage("Pengumuman berhasil disimpan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Pengumuman tidak berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(announcement: Announcement) {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/announcements", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: announcement.id,
          title: announcement.title,
          body: announcement.body,
          expiresOn: announcement.expiresAt?.slice(0, 10) || "",
          published: !announcement.published,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Status pengumuman tidak berhasil diubah.");
      await load();
      router.refresh();
      setMessage("Status pengumuman berhasil diperbarui.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Status pengumuman tidak berhasil diubah.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel" style={{ marginBottom: 14 }}>
      <div className="panel-head"><div><h2 className="panel-title">Pengumuman untuk keluarga</h2><div className="panel-subtitle">Pengumuman aktif tampil di Portal Orang Tua/Wali dan masuk ke notifikasi keluarga.</div></div></div>
      <form className="form-grid" style={{ padding: "0 20px 18px" }} onSubmit={submit}>
        <div className="field"><label htmlFor="announcementTitle">Judul</label><input id="announcementTitle" name="title" minLength={3} maxLength={120} required /></div>
        <div className="field"><label htmlFor="announcementExpires">Tampilkan sampai (opsional)</label><input id="announcementExpires" name="expiresOn" type="date" /></div>
        <div className="field full"><label htmlFor="announcementBody">Isi pengumuman</label><textarea id="announcementBody" name="body" minLength={5} maxLength={3000} rows={4} required /></div>
        <div className="field full"><label><input type="checkbox" name="published" defaultChecked /> Tampilkan sekarang kepada orang tua</label></div>
        <div className="field full" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan pengumuman"}</button>
          {message ? <span role="status" className="field-help">{message}</span> : null}
        </div>
      </form>
      {announcements.length ? (
        <div className="table-wrap">
          <table><thead><tr><th>Judul</th><th>Dibuat</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>{announcements.map(item => (
              <tr key={item.id}>
                <td>{item.title}<small>{item.body}</small></td>
                <td>{new Date(item.createdAt).toLocaleDateString("id-ID")}</td>
                <td>{item.published ? "Tampil" : "Disimpan"}</td>
                <td><button className="btn btn-small" type="button" disabled={saving} onClick={() => toggle(item)}>{item.published ? "Sembunyikan" : "Tampilkan"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="empty-state"><strong>Belum ada pengumuman</strong>{message || "Buat pengumuman agar terlihat oleh orang tua/wali."}</div>}
    </section>
  );
}
