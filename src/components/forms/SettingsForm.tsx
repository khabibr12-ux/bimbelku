"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
type SettingsData = {
  registrationFee: number;
  intensiveBilling: string;
  schoolYear: string;
  operatingDays: string[];
  openingTime: string;
  closingTime: string;
  contactPhone: string | null;
  contactEmail: string | null;
  sessionMinutes: number;
  roomCount: number;
  roomCapacity: number;
  sdTuition: number;
  smpTuition: number;
  sdWeeklyFreq: number;
  smpWeeklyFreq: number;
  sdTutorRate: number;
  smpTutorRate: number;
};

export function SettingsForm() {
  const router = useRouter();
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [message, setMessage] = useState("Memuat pengaturan…");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then(async response => {
        const result = await response.json() as { settings?: SettingsData | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Pengaturan tidak dapat dimuat.");
        if (active) {
          setSettings(result.settings || null);
          setMessage(result.settings ? "" : "Pengaturan sistem belum tersedia.");
        }
      })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : "Pengaturan tidak dapat dimuat.");
      });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setMessage("");
    const payload = {
      registrationFee: Number(form.get("registrationFee")),
      intensiveBilling: "monthly",
      schoolYear: String(form.get("schoolYear") || ""),
      operatingDays: form.getAll("operatingDays").map(String),
      openingTime: String(form.get("openingTime") || ""),
      closingTime: String(form.get("closingTime") || ""),
      contactPhone: String(form.get("contactPhone") || ""),
      contactEmail: String(form.get("contactEmail") || ""),
      sessionMinutes: Number(form.get("sessionMinutes")),
      roomCount: Number(form.get("roomCount")),
      roomCapacity: Number(form.get("roomCapacity")),
      sdTuition: Number(form.get("sdTuition")),
      smpTuition: Number(form.get("smpTuition")),
      sdWeeklyFreq: Number(form.get("sdWeeklyFreq")),
      smpWeeklyFreq: Number(form.get("smpWeeklyFreq")),
      sdTutorRate: Number(form.get("sdTutorRate")),
      smpTutorRate: Number(form.get("smpTutorRate")),
    };
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { settings?: SettingsData; error?: string };
      if (!response.ok) {
        setMessage(result.error || "Pengaturan tidak berhasil disimpan.");
        return;
      }
      setSettings(result.settings || null);
      setMessage("Pengaturan berhasil disimpan.");
      router.refresh();
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  if (!settings) return <div className="alert" role="status">{message}</div>;

  return (
    <form onSubmit={submit}>
      <div className="two-column">
        <section className="panel">
          <div className="panel-head"><div><h2 className="panel-title">Tarif dan aturan program</h2><div className="panel-subtitle">Tarif baru hanya berlaku pada tagihan berikutnya.</div></div></div>
          <div className="form-grid" style={{ padding: "0 20px 20px" }}>
            <div className="field"><label htmlFor="registrationFee">Biaya pendaftaran</label><input id="registrationFee" name="registrationFee" type="number" min="0" step="1" defaultValue={settings.registrationFee} required /></div>
            <div className="field"><label>Jatuh tempo SPP</label><input value="Tanggal 10 setiap bulan" disabled readOnly /></div>
            <div className="field"><label htmlFor="sdTuition">SPP Reguler SD</label><input id="sdTuition" name="sdTuition" type="number" min="1" step="1" defaultValue={settings.sdTuition} required /></div>
            <div className="field"><label htmlFor="smpTuition">SPP Reguler SMP</label><input id="smpTuition" name="smpTuition" type="number" min="1" step="1" defaultValue={settings.smpTuition} required /></div>
            <div className="field"><label htmlFor="sdTutorRate">Honor tentor SD / sesi</label><input id="sdTutorRate" name="sdTutorRate" type="number" min="1" step="1" defaultValue={settings.sdTutorRate} required /></div>
            <div className="field"><label htmlFor="smpTutorRate">Honor tentor SMP / sesi</label><input id="smpTutorRate" name="smpTutorRate" type="number" min="1" step="1" defaultValue={settings.smpTutorRate} required /></div>
            <div className="field"><label htmlFor="sdWeeklyFreq">Frekuensi SD / minggu</label><input id="sdWeeklyFreq" name="sdWeeklyFreq" type="number" min="1" max="7" defaultValue={settings.sdWeeklyFreq} required /></div>
            <div className="field"><label htmlFor="smpWeeklyFreq">Frekuensi SMP / minggu</label><input id="smpWeeklyFreq" name="smpWeeklyFreq" type="number" min="1" max="7" defaultValue={settings.smpWeeklyFreq} required /></div>
            <div className="field"><label htmlFor="schoolYear">Tahun ajaran</label><input id="schoolYear" name="schoolYear" pattern="\d{4}/\d{4}" defaultValue={settings.schoolYear} required /></div>
            <div className="field"><label>Biaya intensif ujian</label><input value="Rp150.000 / bulan (Januari–April)" disabled readOnly /></div>
            <div className="field full"><span className="field-help">Diskon saudara kandung 10% pada SPP dan pendaftaran. Intensif hanya untuk kelas 6 SD / kelas 9 SMP dan tidak mendapat diskon keluarga.</span></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2 className="panel-title">Jadwal dan kapasitas</h2><div className="panel-subtitle">Batas ini diperiksa saat jadwal dibuat.</div></div></div>
          <div className="form-grid" style={{ padding: "0 20px 20px" }}>
            <div className="field"><label htmlFor="openingTime">Jam mulai operasional</label><input id="openingTime" name="openingTime" type="time" defaultValue={settings.openingTime} required /></div>
            <div className="field"><label htmlFor="closingTime">Jam tutup operasional</label><input id="closingTime" name="closingTime" type="time" defaultValue={settings.closingTime} required /></div>
            <div className="field"><label htmlFor="sessionMinutes">Durasi sesi (menit)</label><input id="sessionMinutes" name="sessionMinutes" type="number" min="30" max="240" step="30" defaultValue={settings.sessionMinutes} required /></div>
            <div className="field"><label htmlFor="roomCount">Jumlah ruang</label><input id="roomCount" name="roomCount" type="number" min="1" max="20" defaultValue={settings.roomCount} required /></div>
            <div className="field"><label htmlFor="roomCapacity">Kapasitas per kelas</label><input id="roomCapacity" name="roomCapacity" type="number" min="1" max="48" defaultValue={settings.roomCapacity} required /></div>
            <div className="field"><label htmlFor="contactPhone">Nomor kontak bimbel</label><input id="contactPhone" name="contactPhone" type="tel" maxLength={24} defaultValue={settings.contactPhone || ""} /></div>
            <div className="field"><label htmlFor="contactEmail">Email kontak bimbel</label><input id="contactEmail" name="contactEmail" type="email" maxLength={254} defaultValue={settings.contactEmail || ""} /></div>
            <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend>Hari operasional</legend>
              <div className="weekday-options">
                {days.map(day => <label key={day}><input type="checkbox" name="operatingDays" value={day} defaultChecked={settings.operatingDays.includes(day)} /> {day}</label>)}
              </div>
            </fieldset>
          </div>
        </section>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}>
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan pengaturan"}</button>
        {message ? <span role="status" className="field-help">{message}</span> : null}
      </div>
    </form>
  );
}
