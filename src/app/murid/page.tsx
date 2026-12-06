import { StatCard } from "@/components/dashboard/StatCard";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  const [invoices, schedules] = await Promise.all([
    user?.studentId ? prisma.invoice.count({ where: { studentId: user.studentId, status: { in:["UNPAID","PARTIAL"] } } }) : 0,
    user?.studentId ? prisma.scheduleStudent.count({ where: { studentId: user.studentId } }) : 0,
  ]);
  return <>
    <div className="page-heading"><div><div className="eyebrow">BIMBEL CERDAS <span>·</span> DASHBOARD</div><h1>Halo, selamat datang 👋</h1><p>Ringkasan jadwal belajar, tagihan, dan hasil tryout Anda.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Tagihan aktif" value={invoices} detail="Tagihan belum lunas" icon="▤" tone="icon-peach"/>
      <StatCard label="Jadwal kelas" value={schedules} detail="Sesi belajar terjadwal" icon="▦" tone="icon-mint"/>
      <StatCard label="Absensi" value="Lihat" detail="Riwayat kehadiran" icon="☑" tone="icon-lavender"/>
      <StatCard label="Nilai tryout" value="Lihat" detail="Hasil pembelajaran" icon="▧" tone="icon-rose"/>
    </div>
  </>;
}
