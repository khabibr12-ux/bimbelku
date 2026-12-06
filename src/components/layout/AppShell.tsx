"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoutButton } from "@/components/ui/LogoutButton";

type Item = { href: string; label: string; group: string };

const icons: Record<string, string> = {
  Dashboard: "▦",
  "Data murid": "♙",
  "Daftar peserta": "♙",
  "Tagihan & pembayaran": "▤",
  "Jadwal kelas": "▦",
  Absensi: "☑",
  "Tentor & honor": "♧",
  Keuangan: "◈",
  "Tryout & laporan": "▧",
  Pengaturan: "⚙",
  Profil: "♙",
  "Data Anak": "♙",
  "Perkembangan Akademik": "▧",
  "Pengumuman & Notifikasi": "◉",
  "Profil Orang Tua": "♙",
  "Kontak Bimbel": "☎",
  "Pengumuman Bimbel": "◉",
};

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
}

export function AppShell({
  role,
  username,
  items,
  children,
}: {
  role: string;
  username: string;
  items: Item[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const currentItem = items
    .filter(item => item.href === pathname || (item.href !== "/" && pathname.startsWith(`${item.href}/`)))
    .sort((left, right) => right.href.length - left.href.length)[0];
  const currentPage = currentItem?.label || items[0]?.label || "Dashboard";
  const avatar = initials(username);
  const isActive = (item: Item) => item.href === currentItem?.href;

  return (
    <div className="app-shell">
      {sidebarOpen ? <button className="mobile-overlay show" type="button" aria-label="Tutup navigasi" onClick={() => setSidebarOpen(false)} /> : null}
      <aside className={`sidebar${sidebarOpen ? " open" : ""}`} id="sidebar" aria-label="Navigasi utama">
        <Link className="brand" href="/" aria-label="Bimbelku" onClick={() => setSidebarOpen(false)}>
          <img className="brand-logo" src="/logo/bimbelku-logo.png" alt="Bimbelku — Teman Belajar, Raih Prestasi" />
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace">
          <span className="workspace-icon">✦</span>
          <span><strong>Bimbel Cerdas</strong><small>Tahun ajaran 2026/2027</small></span>
          <span className="chevron">⌄</span>
        </div>
        <nav className="main-nav" aria-label="Menu utama">
          {items.map((item, index) => (
            <div key={`${item.href}-${item.label}`}>
              {(index === 0 || items[index - 1].group !== item.group) ? <div className={`nav-group-label${index === 0 ? "" : " nav-group-spaced"}`}>{item.group}</div> : null}
              <Link
                className={`nav-link${isActive(item) ? " active" : ""}`}
                aria-current={isActive(item) ? "page" : undefined}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="nav-icon">{icons[item.label] || "•"}</span>{item.label}
              </Link>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-icon">?</span>
            <strong>Butuh bantuan?</strong>
            <small>Pelajari panduan penggunaan sistem.</small>
            <Link href="/#panduan">Buka panduan <span>↗</span></Link>
          </div>
          <div className="profile-button">
            <span className="avatar avatar-indigo">{avatar}</span>
            <span className="profile-name"><strong>{username}</strong><small>{role}</small></span>
            <span className="more">•••</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" type="button" aria-label="Buka navigasi" aria-expanded={sidebarOpen} aria-controls="sidebar" onClick={() => setSidebarOpen(value => !value)}>☰</button>
          <div className="breadcrumbs"><span>Beranda</span><span className="crumb-sep">/</span><strong>{currentPage}</strong></div>
          <div className="topbar-actions">
            <label className="global-search"><span>⌕</span><input type="search" placeholder="Cari murid, tagihan..." aria-label="Pencarian global" /><kbd>⌘ K</kbd></label>
            <button className="icon-button notification-button" aria-label="Notifikasi">♧<i /></button>
            <span className="topbar-divider" />
            <div className="topbar-user"><span className="avatar avatar-indigo">{avatar}</span><span className="topbar-user-name">{username}</span><span className="chevron">⌄</span></div>
            <LogoutButton />
          </div>
        </header>
        <div className="page-content">{children}</div>
        <footer className="footer">
          <span>© 2026 Bimbelku Management System</span>
          <span>Neon PostgreSQL <i /> <span>Terhubung melalui Prisma</span></span>
        </footer>
      </main>
    </div>
  );
}
