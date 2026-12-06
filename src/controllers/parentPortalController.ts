import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { parentPortalModel } from "@/models/parentPortalModel";

export type ParentSection =
  | "dashboard" | "anak" | "jadwal" | "absensi" | "akademik"
  | "pembayaran" | "laporan" | "pengumuman" | "profil" | "kontak";

export type ParentPortalData = {
  title: string;
  description: string;
  caption: string;
  columns: string[];
  rows: string[][];
  emptyMessage: string;
  summary: Array<{ label: string; value: string; detail: string }>;
  graph: Array<{ period: string; label: string; average: number; count: number }>;
  reports: Array<{ studentId: string; studentName: string; period: string; status: string }>;
  paymentHistory: Array<{
    id: string;
    students: string;
    date: string;
    periods: string;
    amount: number;
    method: string;
    status: string;
    receiptHref: string | null;
  }>;
  contacts: { phone: string | null; email: string | null };
  notices: Array<{ title: string; body: string; date: Date; kind: string }>;
};

const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);

const formatDate = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(value) : "—";

const paymentStatus: Record<string, string> = {
  PENDING: "Menunggu verifikasi",
  VERIFIED: "Terverifikasi",
  REJECTED: "Ditolak",
};

const invoiceStatus: Record<string, string> = {
  UNPAID: "Belum lunas",
  PARTIAL: "Dibayar sebagian",
  PAID: "Lunas",
  CANCELLED: "Dibatalkan",
};

function invoiceStatusLabel(invoice: {
  status: string;
  dueDate: Date;
  tuition: number;
  discount: number;
  intensive: number;
  registration: number;
  paid: number;
}) {
  if (outstanding(invoice) > 0 && invoice.status !== "CANCELLED" && invoice.dueDate.getTime() < Date.now()) {
    return "Terlambat";
  }
  return invoiceStatus[invoice.status] || invoice.status;
}

const attendanceStatus: Record<string, string> = {
  PRESENT: "Hadir",
  PERMIT: "Izin",
  SICK: "Sakit",
  ABSENT: "Alfa",
};

const titles: Record<ParentSection, { title: string; description: string }> = {
  dashboard: { title: "Dashboard Orang Tua", description: "Ringkasan jadwal, kehadiran, akademik, dan administrasi anak." },
  anak: { title: "Data Anak", description: "Profil anak yang terhubung ke akun keluarga Anda." },
  jadwal: { title: "Jadwal Pembelajaran", description: "Jadwal kelas anak, tentor, ruangan, dan informasi penggantian." },
  absensi: { title: "Monitoring Absensi", description: "Riwayat kehadiran, izin, dan kelas pengganti anak." },
  akademik: { title: "Perkembangan Akademik", description: "Nilai tryout dan grafik perkembangan anak per periode." },
  pembayaran: { title: "Tagihan & Pembayaran", description: "Tagihan pendaftaran, SPP, intensif, dan status pembayaran keluarga." },
  laporan: { title: "Laporan Anak", description: "Lihat dan cetak laporan akademik serta kehadiran setiap anak." },
  pengumuman: { title: "Pengumuman & Notifikasi", description: "Informasi dari bimbel dan pembaruan penting aktivitas anak." },
  profil: { title: "Profil Orang Tua/Wali", description: "Informasi kontak akun keluarga yang terhubung dengan anak." },
  kontak: { title: "Kontak Bimbel", description: "Hubungi Admin untuk pertanyaan terkait kegiatan belajar." },
};

function outstanding(invoice: {
  status: string;
  tuition: number;
  discount: number;
  intensive: number;
  registration: number;
  paid: number;
}) {
  if (invoice.status === "CANCELLED") return 0;
  return Math.max(0, invoice.tuition - invoice.discount + invoice.intensive + invoice.registration - invoice.paid);
}

function periodLabel(period: string) {
  const [year, month] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}

export const parentPortalController = {
  async read(user: SessionUser, section: ParentSection): Promise<ParentPortalData> {
    if (user.role !== Role.PARENT || !user.familyId) {
      throw Object.assign(new Error("Akses Portal Orang Tua ditolak."), { status: 403 });
    }

    const [family, history, announcements, contacts] = await Promise.all([
      parentPortalModel.family(user.familyId),
      parentPortalModel.scheduleHistory(user.familyId),
      parentPortalModel.announcements(),
      parentPortalModel.contactSettings(),
    ]);
    if (!family) throw Object.assign(new Error("Data keluarga untuk akun ini tidak ditemukan."), { status: 404 });

    const children = family.students;
    const allSchedules = children.flatMap(student => student.schedules.map(({ schedule }) => ({
      student,
      schedule,
    })));
    const allAttendance = children.flatMap(student => student.attendance.map(record => ({ student, record })))
      .sort((a, b) => b.record.date.getTime() - a.record.date.getTime());
    const allInvoices = children.flatMap(student => student.invoices.map(invoice => ({ student, invoice })))
      .sort((a, b) => b.invoice.period.localeCompare(a.invoice.period));
    const allTryouts = children.flatMap(student => student.tryouts.map(tryout => ({ student, tryout })))
      .sort((a, b) => b.tryout.period.localeCompare(a.tryout.period));
    const totalOutstanding = allInvoices.reduce((sum, item) => sum + outstanding(item.invoice), 0);
    const overdueCount = allInvoices.filter(({ invoice }) =>
      outstanding(invoice) > 0 && invoice.dueDate.getTime() < Date.now(),
    ).length;
    const averageScore = allTryouts.length
      ? Math.round(allTryouts.reduce((sum, item) => sum + item.tryout.score, 0) / allTryouts.length)
      : null;

    const graphMap = new Map<string, number[]>();
    for (const { tryout } of allTryouts) {
      const scores = graphMap.get(tryout.period) || [];
      scores.push(tryout.score);
      graphMap.set(tryout.period, scores);
    }
    const graph = [...graphMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([period, scores]) => ({
        period,
        label: periodLabel(period),
        average: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
        count: scores.length,
      }));

    const reportPeriods = new Map<string, { studentId: string; studentName: string; period: string; status: string }>();
    const currentPeriod = new Date().toISOString().slice(0, 7);
    for (const student of children) {
      const deliveries = student.reportDeliveries;
      if (!deliveries.length) {
        reportPeriods.set(`${student.id}:${currentPeriod}`, {
          studentId: student.id, studentName: student.name, period: currentPeriod, status: "Pratinjau",
        });
      } else {
        for (const delivery of deliveries) {
          reportPeriods.set(`${student.id}:${delivery.period}`, {
            studentId: student.id, studentName: student.name, period: delivery.period, status: delivery.status,
          });
        }
      }
    }

    const notices: ParentPortalData["notices"] = announcements.map(item => ({
      title: item.title,
      body: item.body,
      date: item.createdAt,
      kind: "Pengumuman",
    }));
    for (const { student, invoice } of allInvoices) {
      if (outstanding(invoice) > 0 && invoice.dueDate.getTime() < Date.now()) {
        notices.push({
          title: `Tagihan jatuh tempo · ${student.name}`,
          body: `${periodLabel(invoice.period)} belum lunas sebesar ${money(outstanding(invoice))}.`,
          date: invoice.dueDate,
          kind: "Tagihan",
        });
      }
      for (const allocation of invoice.payments) {
        if (allocation.payment.status === "PENDING" || allocation.payment.status === "REJECTED") {
          notices.push({
            title: `Pembayaran ${paymentStatus[allocation.payment.status].toLowerCase()} · ${student.name}`,
            body: `${money(allocation.amount)} untuk periode ${periodLabel(invoice.period)}.`,
            date: allocation.payment.date,
            kind: "Pembayaran",
          });
        }
      }
    }
    for (const { student, record } of allAttendance.slice(0, 12)) {
      notices.push({
        title: `Absensi ${student.name}: ${attendanceStatus[record.status]}`,
        body: `${record.schedule.title}${record.note ? ` · ${record.note}` : ""}.`,
        date: record.date,
        kind: "Akademik",
      });
    }
    for (const change of history.slice(0, 10)) {
      notices.push({
        title: `Perubahan jadwal · ${change.schedule.title}`,
        body: "Jadwal kelas anak Anda telah diperbarui.",
        date: change.at,
        kind: "Jadwal",
      });
    }
    for (const { student, tryout } of allTryouts.slice(0, 10)) {
      notices.push({
        title: `Nilai baru · ${student.name}`,
        body: `${tryout.subject} (${periodLabel(tryout.period)}): ${tryout.score}/100.`,
        date: new Date(`${tryout.period}-01T00:00:00.000Z`),
        kind: "Akademik",
      });
    }
    notices.sort((a, b) => b.date.getTime() - a.date.getTime());

    const summary = [
      { label: "Anak terhubung", value: String(children.length), detail: "Dalam akun keluarga ini" },
      { label: "Jadwal belajar", value: String(allSchedules.length), detail: "Jadwal mingguan anak" },
      { label: "Tunggakan", value: money(totalOutstanding), detail: overdueCount ? `${overdueCount} tagihan lewat jatuh tempo` : "Tagihan yang belum lunas" },
      { label: "Rata-rata tryout", value: averageScore === null ? "—" : `${averageScore}`, detail: `${allTryouts.length} hasil evaluasi tercatat` },
    ];

    const base: ParentPortalData = {
      ...titles[section],
      caption: "",
      columns: [],
      rows: [],
      emptyMessage: "Belum ada data untuk ditampilkan.",
      summary: section === "dashboard" ? summary : [],
      graph: section === "akademik" || section === "dashboard" ? graph : [],
      reports: [...reportPeriods.values()].sort((a, b) => b.period.localeCompare(a.period)),
      paymentHistory: [],
      contacts: {
        phone: contacts?.contactPhone || null,
        email: contacts?.contactEmail || null,
      },
      notices: notices.slice(0, 30),
    };

    if (section === "dashboard") {
      base.caption = `${children.length} anak · ${notices.length} informasi`;
      base.columns = ["Anak", "Jadwal", "Jenjang / kelas", "Tentor", "Ruangan"];
      base.rows = allSchedules.slice(0, 8).map(({ student, schedule }) => [
        student.name, `${schedule.day} ${schedule.start}–${schedule.end}`,
        `${student.level} ${student.grade}`, schedule.tutor.name, schedule.room,
      ]);
      base.emptyMessage = "Jadwal anak akan tampil setelah Admin mendaftarkan anak ke kelas.";
    } else if (section === "anak") {
      base.caption = `${children.length} anak`;
      base.columns = ["Nama anak", "Jenjang / kelas", "Program", "Status", "Bergabung"];
      base.rows = children.map(student => [
        student.name, `${student.level} ${student.grade}`, student.program,
        student.status.replaceAll("_", " "), formatDate(student.joined),
      ]);
      base.emptyMessage = "Belum ada murid yang terhubung ke keluarga ini.";
    } else if (section === "jadwal") {
      base.caption = `${allSchedules.length} penugasan kelas`;
      base.columns = ["Anak", "Hari / waktu", "Kelas", "Tentor", "Ruangan", "Jenjang"];
      base.rows = allSchedules.map(({ student, schedule }) => [
        student.name, `${schedule.day} ${schedule.start}–${schedule.end}`, schedule.title,
        schedule.tutor.name, schedule.room, `${schedule.level} ${student.grade}`,
      ]);
      base.emptyMessage = "Belum ada jadwal pembelajaran.";
    } else if (section === "absensi") {
      const makeUps = children.flatMap(student => student.makeUpClasses.map(makeUp => [
        student.name, formatDate(makeUp.date), makeUp.schedule.title, "Kelas pengganti",
        makeUp.status === "scheduled" ? "Terjadwal" : makeUp.status === "attended" ? "Terlaksana" : "Terlewat",
      ]));
      base.caption = `${allAttendance.length} catatan absensi`;
      base.columns = ["Anak", "Tanggal", "Kelas", "Jenis", "Status"];
      base.rows = [
        ...allAttendance.map(({ student, record }) => [
          student.name, formatDate(record.date), record.schedule.title, "Absensi",
          attendanceStatus[record.status] || record.status,
        ]),
        ...makeUps,
      ];
      base.emptyMessage = "Belum ada catatan absensi atau kelas pengganti.";
    } else if (section === "akademik") {
      base.caption = `${allTryouts.length} nilai tryout`;
      base.columns = ["Anak", "Periode", "Mata pelajaran", "Nilai", "Catatan tentor"];
      base.rows = allTryouts.map(({ student, tryout }) => [
        student.name, periodLabel(tryout.period), tryout.subject, `${tryout.score}/100`, tryout.note || "—",
      ]);
      base.emptyMessage = "Nilai dan hasil tryout akan tampil setelah dicatat oleh Admin atau Tentor.";
    } else if (section === "pembayaran") {
      const paymentRows = new Map<string, {
        students: Set<string>;
        date: string;
        periods: Set<string>;
        amount: number;
        status: string;
        method: string;
      }>();
      for (const { student, invoice } of allInvoices) {
        for (const allocation of invoice.payments) {
          const row = paymentRows.get(allocation.payment.id) || {
            students: new Set<string>(),
            date: formatDate(allocation.payment.date),
            periods: new Set<string>(),
            amount: 0,
            status: allocation.payment.status,
            method: allocation.payment.method,
          };
          row.students.add(student.name);
          row.periods.add(periodLabel(invoice.period));
          row.amount += allocation.amount;
          paymentRows.set(allocation.payment.id, row);
        }
      }
      base.caption = `${allInvoices.length} tagihan · ${paymentRows.size} transaksi`;
      base.columns = ["Anak", "Periode", "SPP", "Diskon", "Intensif", "Pendaftaran", "Sisa", "Status"];
      base.rows = allInvoices.map(({ student, invoice }) => [
        student.name, periodLabel(invoice.period), money(invoice.tuition), money(invoice.discount),
        money(invoice.intensive), money(invoice.registration), money(outstanding(invoice)),
        invoiceStatusLabel(invoice),
      ]);
      base.paymentHistory = [...paymentRows.entries()].map(([id, row]) => ({
        id,
        students: [...row.students].join(", "),
        date: row.date,
        periods: [...row.periods].join(", "),
        amount: row.amount,
        method: row.method,
        status: paymentStatus[row.status] || row.status,
        receiptHref: row.status === "VERIFIED" ? `/pembayaran/${encodeURIComponent(id)}/struk` : null,
      }));
      base.emptyMessage = "Belum ada tagihan atau pembayaran.";
    } else if (section === "laporan") {
      base.caption = `${base.reports.length} laporan / pratinjau tersedia`;
      base.columns = ["Anak", "Periode", "Status", "Aksi"];
      base.rows = base.reports.map(report => [
        report.studentName, periodLabel(report.period), report.status, "Cetak / simpan PDF",
      ]);
      base.emptyMessage = "Laporan akan tersedia setelah anak terhubung ke akun ini.";
    } else if (section === "pengumuman") {
      base.caption = `${notices.length} informasi`;
      base.columns = ["Jenis", "Informasi", "Tanggal"];
      base.rows = notices.map(notice => [notice.kind, `${notice.title} · ${notice.body}`, formatDate(notice.date)]);
      base.emptyMessage = "Belum ada pengumuman atau notifikasi.";
    } else if (section === "profil") {
      base.caption = "Informasi keluarga";
      base.columns = ["Informasi", "Data"];
      base.rows = [
        ["Nama Orang Tua/Wali", family.name],
        ["Nomor kontak", family.phone || "—"],
        ["Anak terhubung", String(children.length)],
        ["Username akun", user.username],
      ];
      base.emptyMessage = "Profil keluarga belum tersedia.";
    } else {
      base.caption = "Kontak administrasi bimbel";
      base.columns = ["Kanal", "Informasi"];
      base.rows = [
        ["WhatsApp / Telepon", contacts?.contactPhone || "Belum diatur oleh Super Admin"],
        ["Email", contacts?.contactEmail || "Belum diatur oleh Super Admin"],
      ];
      base.emptyMessage = "Informasi kontak belum diatur.";
    }

    return base;
  },
};
