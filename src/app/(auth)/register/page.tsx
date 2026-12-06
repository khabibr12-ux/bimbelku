"use client";
import { useState } from "react";

export default function RegisterPage() {
  const [message, setMessage] = useState("");
  const [level, setLevel] = useState("SD");
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [registrationAmount, setRegistrationAmount] = useState<number | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (form.get("password") !== form.get("confirm")) {
      setMessage("Kata sandi dan konfirmasi kata sandi tidak sama.");
      return;
    }

    setSubmitting(true);
    setMessage("");
    const payload = {
      name: String(form.get("name") || ""),
      parent: String(form.get("parent") || ""),
      phone: String(form.get("phone") || ""),
      level: String(form.get("level") || ""),
      grade: String(form.get("grade") || ""),
      username: String(form.get("username") || ""),
      password: String(form.get("password") || ""),
    };

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json() as { error?: string; registrationAmount?: number };
      if (!response.ok) {
        setMessage(data.error || "Pendaftaran belum berhasil. Periksa kembali data yang diisi.");
        return;
      }
      formElement.reset();
      setRegistrationAmount(data.registrationAmount ?? 0);
      setComplete(true);
    } catch {
      setMessage("Tidak dapat menghubungi server. Periksa koneksi internet lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-register">
        <a className="brand auth-brand" href="/login" aria-label="Bimbelku">
          <img className="brand-logo" src="/logo/bimbelku-logo.png" alt="Bimbelku — Teman Belajar, Raih Prestasi" />
        </a>
        <div className="eyebrow">PENDAFTARAN MURID</div>
        <h1>Daftar sebagai murid</h1>
        <p className="auth-description">Isi data murid dan buat akun. Anda dapat masuk setelah pendaftaran dikirim.</p>
        <p className="auth-note">Setelah mendaftar, Anda langsung masuk untuk melihat tagihan dan mengajukan pembayaran. Status peserta dan benefit kaos/modul aktif setelah pembayaran pendaftaran diverifikasi.</p>
        {complete ? (
          <div className="auth-success" role="status">
            <strong>Pendaftaran berhasil!</strong>
            <p>{registrationAmount
              ? `Tagihan pendaftaran Anda Rp ${registrationAmount.toLocaleString("id-ID")}. Anda dapat mengajukan transfer dan mengunggah bukti pembayaran.`
              : "Tidak ada tagihan pendaftaran yang perlu dibayar. Tagihan lainnya akan muncul di halaman pembayaran."}</p>
            <p>Status peserta dan benefit kaos/modul aktif setelah pembayaran pendaftaran lunas dan diverifikasi Admin.</p>
            <a className="btn btn-primary auth-submit" href="/murid/tagihan">Lihat tagihan &amp; bayar</a>
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <div className="registration-grid">
              <label>Nama lengkap murid<input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
              <label>Nama orang tua/wali<input name="parent" required minLength={2} maxLength={100} /></label>
              <label>Nomor WhatsApp orang tua/wali<input name="phone" type="tel" inputMode="tel" required maxLength={24} /></label>
              <label>Jenjang<select name="level" required value={level} onChange={event => setLevel(event.target.value)}><option value="SD">SD</option><option value="SMP">SMP</option></select></label>
              <label>Kelas sekolah<select name="grade" required defaultValue=""><option value="">Pilih kelas</option>{(level === "SD" ? [4, 5, 6] : [7, 8, 9]).map(grade => <option value={grade} key={grade}>{grade}</option>)}</select></label>
              <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={32} pattern={"[A-Za-z0-9._\\-]{3,32}"} /></label>
              <label>Kata sandi<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
              <label>Ulangi kata sandi<input name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
            </div>
            <p className="auth-footnote">Username 3–32 karakter. Kata sandi harus 12–128 karakter.</p>
            {message ? <p className="auth-message" role="alert">{message}</p> : null}
            <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>
              {submitting ? "Mengirim pendaftaran…" : "Kirim pendaftaran"}
            </button>
          </form>
        )}
        {!complete ? <p className="auth-footnote">Sudah punya akun? <a href="/login">Masuk di sini</a></p> : null}
      </section>
    </main>
  );
}
