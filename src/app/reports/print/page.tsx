import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { PrintButton } from "@/components/ui/PrintButton";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function monthLabel(period: string) {
  const [year, month] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}

export default async function ReportPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; period?: string }>;
}) {
  const user = await requireUser();
  const { studentId, period } = await searchParams;
  if (!studentId || !period || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) notFound();
  if (user.role === Role.STUDENT && user.studentId !== studentId) notFound();
  const [year, month] = period.split("-").map(Number);
  const periodStart = new Date(Date.UTC(year, month - 1, 1));
  const periodEnd = new Date(Date.UTC(year, month, 1));

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      attendance: {
        where: {
          date: {
            gte: periodStart,
            lt: periodEnd,
          },
        },
        include: { schedule: true },
        orderBy: { date: "asc" },
      },
      tryouts: { where: { period }, orderBy: { subject: "asc" } },
      reportDeliveries: { where: { period }, take: 1 },
    },
  });
  if (!student) notFound();

  if (user.role === Role.PARENT && user.familyId !== student.familyId) notFound();

  if (user.role === Role.TUTOR) {
    const assigned = await prisma.scheduleStudent.findFirst({
      where: { studentId, schedule: { tutorId: user.tutorId ?? "__unlinked__" } },
      select: { studentId: true },
    });
    if (!assigned) notFound();
  }

  const attendanceCounts = {
    PRESENT: student.attendance.filter(record => record.status === "PRESENT").length,
    PERMIT: student.attendance.filter(record => record.status === "PERMIT").length,
    SICK: student.attendance.filter(record => record.status === "SICK").length,
    ABSENT: student.attendance.filter(record => record.status === "ABSENT").length,
  };
  const average = student.tryouts.length
    ? Math.round(student.tryouts.reduce((sum, record) => sum + record.score, 0) / student.tryouts.length)
    : null;

  return (
    <main style={{ maxWidth: 820, margin: "32px auto", padding: "24px", background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div><div className="eyebrow">BIMBEL CERDAS · LAPORAN PERKEMBANGAN</div><h1 style={{ margin: "6px 0" }}>{monthLabel(period)}</h1></div>
        <PrintButton />
      </div>
      <article id="printable-report">
        <header><h1>Bimbel Cerdas</h1><p>Laporan Perkembangan Murid · {monthLabel(period)}</p></header>
        <hr />
        <h2>{student.name}</h2>
        <p>Jenjang {student.level} kelas {student.grade} · Orang tua/wali {student.parent}</p>
        <h3>Kehadiran</h3>
        <p>Hadir: {attendanceCounts.PRESENT} · Izin: {attendanceCounts.PERMIT} · Sakit: {attendanceCounts.SICK} · Alfa: {attendanceCounts.ABSENT}</p>
        <h3>Tryout dan perkembangan</h3>
        <p>Rata-rata nilai: {average ?? "—"}</p>
        {student.tryouts.length ? (
          <div className="table-wrap">
            <table><thead><tr><th>Mata pelajaran</th><th>Nilai</th><th>Catatan tentor</th></tr></thead>
              <tbody>{student.tryouts.map(record => <tr key={record.id}><td>{record.subject}</td><td>{record.score}</td><td>{record.note || "—"}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p>Belum ada nilai tryout pada periode ini.</p>}
        <h3>Riwayat kehadiran</h3>
        {student.attendance.length ? (
          <div className="table-wrap">
            <table><thead><tr><th>Tanggal</th><th>Kelas</th><th>Status</th><th>Catatan</th></tr></thead>
              <tbody>{student.attendance.map(record => <tr key={record.id}><td>{record.date.toLocaleDateString("id-ID", { timeZone: "UTC" })}</td><td>{record.schedule.title}</td><td>{record.status}</td><td>{record.note || "—"}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p>Belum ada catatan kehadiran pada periode ini.</p>}
        <footer style={{ marginTop: 32, color: "#718098", fontSize: 12 }}>
          Disiapkan {new Date().toLocaleDateString("id-ID")} · {student.reportDeliveries[0]?.id || "Pratinjau"}
        </footer>
      </article>
    </main>
  );
}
