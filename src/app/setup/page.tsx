"use client";
import { useState } from "react";

export default function SetupPage() {
  const [message,setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const accounts: Record<string,{username:string;password:string}> = {};
    for (const key of ["owner","admin","tutor","student"]) {
      accounts[key] = { username: String(form.get(`${key}-username`) || ""), password: String(form.get(`${key}-password`) || "") };
    }
    const response = await fetch("/api/auth/setup",{method:"POST",headers:{ "Content-Type":"application/json" },body:JSON.stringify({accounts})});
    const data = await response.json();
    if (response.ok) window.location.href="/login";
    else setMessage(data.error || "Setup gagal.");
  }
  const labels: Record<string,string> = {owner:"Super Admin",admin:"Admin",tutor:"Tentor",student:"Murid"};
  return (
    <main className="auth-page">
      <form className="auth-card auth-setup-card" onSubmit={submit}>
        <a className="brand auth-brand" href="/login" aria-label="Bimbelku"><img className="brand-logo" src="/logo/bimbelku-logo.png" alt="Bimbelku — Teman Belajar, Raih Prestasi" /></a>
        <div className="eyebrow">SETUP AWAL</div>
        <h1>Setup akun Bimbelku</h1>
        <p className="auth-description">Buat satu akun untuk setiap aktor. Kata sandi minimum 12 karakter.</p>
        {Object.entries(labels).map(([key,label]) =>
          <div key={key}>
            <h3>{label}</h3>
            <div className="field"><label>Username</label><input name={`${key}-username`} required minLength={3}/></div>
            <div className="field"><label>Kata sandi</label><input name={`${key}-password`} type="password" required minLength={12}/></div>
          </div>
        )}
        {message ? <p className="auth-message">{message}</p> : null}
        <button className="btn btn-primary">Selesaikan setup</button>
      </form>
    </main>
  );
}
