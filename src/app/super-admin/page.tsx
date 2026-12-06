import { StatCard } from "@/components/dashboard/StatCard";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [students, tutors, schedules, unpaid] = await Promise.all([
    prisma.student.count(), prisma.tutor.count(), prisma.schedule.count(),
    prisma.invoice.count({ where: { status: { in: ["UNPAID","PARTIAL"] } } }),
  ]);
  return <>
    <div className="page-heading"><div><div className="eyebrow">BIMBEL CERDAS <span>·</span> DASHBOARD</div><h1>Selamat datang, Super Admin 👋</h1><p>Berikut ringkasan operasional bimbel hari ini.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Total murid aktif" value={students} detail="Murid terdaftar" icon="♙" tone="icon-lavender"/>
      <StatCard label="Total tentor" value={tutors} detail="Profil tentor" icon="♧" tone="icon-mint"/>
      <StatCard label="Jadwal kelas" value={schedules} detail="Sesi terdaftar" icon="▦" tone="icon-peach"/>
      <StatCard label="Tagihan belum lunas" value={unpaid} detail="Perlu ditindaklanjuti" icon="▤" tone="icon-rose"/>
    </div>
    <section className="panel"><div className="panel-head"><div><h2 className="panel-title">Aktivitas sistem</h2><div className="panel-subtitle">Catatan operasional tersedia melalui menu Pengaturan dan Laporan.</div></div></div></section>
  </>;
}
