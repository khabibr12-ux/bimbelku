import { StatCard } from "@/components/dashboard/StatCard";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  const schedules = user?.tutorId ? await prisma.schedule.count({ where: { tutorId: user.tutorId } }) : 0;
  const students = user?.tutorId ? await prisma.scheduleStudent.count({ where: { schedule: { tutorId: user.tutorId } } }) : 0;
  return <>
    <div className="page-heading"><div><div className="eyebrow">BIMBEL CERDAS <span>·</span> DASHBOARD</div><h1>Selamat datang, Tentor 👋</h1><p>Lihat jadwal mengajar yang ditugaskan ke profil Anda.</p></div></div>
    <div className="stats-grid">
      <StatCard label="Jadwal saya" value={schedules} detail="Sesi per minggu" icon="▦" tone="icon-lavender"/>
      <StatCard label="Murid binaan" value={students} detail="Pada jadwal yang ditugaskan" icon="♙" tone="icon-mint"/>
      <StatCard label="Absensi" value="Kelola" detail="Catat kehadiran kelas" icon="☑" tone="icon-peach"/>
      <StatCard label="Nilai tryout" value="Lihat" detail="Perkembangan akademik" icon="▧" tone="icon-rose"/>
    </div>
  </>;
}
