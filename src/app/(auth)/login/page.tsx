"use client";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const [setupRequired, setSetupRequired] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    fetch("/api/auth/status")
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Status database tidak tersedia.");
        setSetupRequired(Boolean(data.setupRequired));
      })
      .catch(error => setMessage(error instanceof Error ? error.message : "Status database tidak tersedia."));
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login",{method:"POST",headers:{ "Content-Type":"application/json" },body:JSON.stringify(Object.fromEntries(form))});
    const data = await response.json();
    if (!response.ok) return setMessage(data.error || "Login gagal.");
    const paths: Record<string,string> = {"SUPER_ADMIN":"/super-admin",ADMIN:"/admin",TUTOR:"/tentor",STUDENT:"/murid",PARENT:"/orang-tua"};
    window.location.href = paths[data.user.role] || "/";
  }
  return <main className="auth-page">
    <section className="auth-card">
      <a className="brand auth-brand" href="/login" aria-label="Bimbelku"><img className="brand-logo" src="/logo/bimbelku-logo.png" alt="Bimbelku — Teman Belajar, Raih Prestasi" /></a>
      <div className="eyebrow">AKSES AKUN</div>
      <h1>Masuk ke Bimbelku</h1>
      <p className="auth-description">Pilih aktor dan masuk dengan username serta kata sandi Anda.</p>
      {setupRequired ? <p className="auth-footnote">Belum ada akun. <a href="/setup"><strong>Lanjutkan setup akun pertama</strong></a>.</p> : null}
      <form className="auth-form" onSubmit={submit}>
        <label>Masuk sebagai<select name="role" required defaultValue=""><option value="" disabled>Pilih aktor</option><option value="Super Admin">Pemilik</option><option value="Admin">Admin</option><option value="Tentor">Tentor</option><option value="Murid">Murid</option><option value="Orang Tua/Wali">Orang Tua/Wali</option></select></label>
        <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={32} /></label>
        <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required /></label>
        {message ? <p className="auth-message" role="alert">{message}</p> : null}
        <button className="btn btn-primary auth-submit" type="submit">Masuk</button>
      </form>
      <p className="auth-footnote">Belum punya akun murid? <a href="/register">Daftar sebagai murid</a></p>
    </section>
  </main>;
}
