import { StatCard } from "@/components/dashboard/StatCard";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [students, schedules, pending] = await Promise.all([
    prisma.student.count({ where: { status: "ACTIVE" } }), prisma.schedule.count(),
    prisma.payment.count({ where: { status: "PENDING" } }),
  ]);
  return <>
    <div className="page-heading"><div><div className="eyebrow">BIMBEL CERDAS <span>·</span> DASHBOARD</div><h1>Selamat datang, Admin 👋</h1><p>Operasional murid, jadwal, dan verifikasi pembayaran.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Murid aktif" value={students} detail="Terdaftar di bimbel" icon="♙" tone="icon-lavender"/>
      <StatCard label="Jadwal kelas" value={schedules} detail="Sesi pembelajaran" icon="▦" tone="icon-mint"/>
      <StatCard label="Pembayaran menunggu" value={pending} detail="Menunggu verifikasi" icon="▤" tone="icon-peach"/>
      <StatCard label="Status operasional" value="Aktif" detail="Semua layanan berjalan" icon="✓" tone="icon-rose"/>
    </div>
  </>;
}
