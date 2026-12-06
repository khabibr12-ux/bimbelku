import { Role } from "@prisma/client";
import { requireUser } from "@/lib/session";
import { featureModel } from "@/models/featureModel";

export type FeaturePageData = {
  caption: string;
  columns: string[];
  rows: string[][];
  emptyMessage: string;
  studentRoster?: Array<{
    id: string;
    name: string;
    parent: string;
    phone: string;
    familyName: string;
    level: "SD" | "SMP";
    grade: string;
    program: string;
    status: string;
    joined: string;
    registrationPaid: boolean;
    shirtDelivered: boolean;
    moduleDelivered: boolean;
    intensiveEnrolled: boolean;
    username: string | null;
  }>;
  summary?: Array<{ label: string; value: string }>;
  canCreateStudent?: boolean;
  canCreateTutor?: boolean;
  canRecordAttendance?: boolean;
  canRecordTryout?: boolean;
  canManageSchedules?: boolean;
  canEnrollSchedules?: boolean;
  canManageFinance?: boolean;
  canPayTutor?: boolean;
  canManageReports?: boolean;
  showDataTable?: boolean;
  registrationPayments?: Array<{ id: string; label: string; proofName: string | null; proofAvailable: boolean }>;
  paymentWorkflow?: {
    isStudent: boolean;
    canRecordPayment: boolean;
    invoices: Array<{ id: string; label: string; outstanding: number }>;
    pendingPayments: Array<{ id: string; label: string; proofName: string | null; proofAvailable: boolean }>;
    invoiceLedger?: Array<{
      id: string;
      student: string;
      period: string;
      dueDate: string;
      tuition: number;
      discount: number;
      intensive: number;
      registration: number;
      total: number;
      paid: number;
      outstanding: number;
      status: string;
    }>;
    paymentHistory?: Array<{
      id: string;
      date: string;
      amount: number;
      method: string;
      periods: string;
      students: string;
      status: "PENDING" | "VERIFIED" | "REJECTED";
      rejectionReason: string | null;
    }>;
  };
};

const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);

const date = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(value) : "—";

const label = (value: string) =>
  value.replaceAll("_", " ").toLowerCase().replace(/\b\p{L}/gu, character => character.toUpperCase());

const studentStatusLabels: Record<string, string> = {
  ACTIVE: "Aktif",
  CANDIDATE: "Calon",
  TEMPORARY_INACTIVE: "Nonaktif sementara",
  GRADUATED: "Lulus",
};

const studentStatusLabel = (status: string) => studentStatusLabels[status] || label(status);

const invoiceStatusLabels: Record<string, string> = {
  UNPAID: "Belum dibayar",
  PARTIAL: "Sebagian",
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
  const outstanding = invoiceOutstanding(invoice);
  if (outstanding > 0 && invoice.status !== "CANCELLED" && invoice.dueDate.getTime() < Date.now()) return "Terlambat";
  return invoiceStatusLabels[invoice.status] || label(invoice.status);
}

function invoiceOutstanding(invoice: {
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

const noRecords = (title: string) => `Belum ada data ${title.toLowerCase()} yang tercatat.`;

function assertAllowed(userRole: Role, roles: Role[], feature: string) {
  if (!roles.includes(userRole)) throw Object.assign(new Error(`Akses ${feature} ditolak.`), { status: 403 });
}

export const featureController = {
  async read(title: string): Promise<FeaturePageData> {
    const user = await requireUser();
    const managementRoles = [Role.SUPER_ADMIN, Role.ADMIN];
    const studentScope = user.role === Role.STUDENT ? { studentId: user.studentId ?? "__unlinked__" } : {};
    const tutorScope = user.role === Role.TUTOR ? { tutorId: user.tutorId ?? "__unlinked__" } : {};

    if (title === "Profil Saya") {
      assertAllowed(user.role, [Role.STUDENT], title);
    } else if (title === "Murid Binaan" || title === "Jadwal Saya" || title === "Absensi Murid" || title === "Penilaian Murid") {
      assertAllowed(user.role, [Role.TUTOR], title);
    } else if (title === "Pengaturan Sistem") {
      assertAllowed(user.role, [Role.SUPER_ADMIN], title);
    } else if (title === "Data Murid" || title === "Daftar Peserta") {
      assertAllowed(user.role, managementRoles, title);
    } else if (["Keuangan", "Laporan", "Laporan Akademik"].includes(title) && user.role === Role.STUDENT) {
      assertAllowed(user.role, managementRoles, title);
    }

    if (["Data Murid", "Daftar Peserta", "Murid Binaan", "Profil Saya"].includes(title)) {
      const isManagementRoster = ["Data Murid", "Daftar Peserta"].includes(title);
      const [students, pendingRegistrationPayments] = await Promise.all([
        isManagementRoster
          ? featureModel.studentRoster()
          : featureModel.students(
              title === "Profil Saya" ? studentScope : user.role === Role.TUTOR ? tutorScope : studentScope,
            ),
        user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN
          ? featureModel.pendingRegistrationPayments()
          : Promise.resolve([]),
      ]);
      return {
        caption: `${students.length} murid`,
        columns: ["Nama murid", "Keluarga", "Jenjang / kelas", "Program", "Status", "Telepon"],
        rows: students.map(student => [
          student.name,
          student.family.name,
          `${student.level} · ${student.grade}`,
          student.program,
          studentStatusLabel(student.status),
          student.phone || "—",
        ]),
        emptyMessage: noRecords("murid"),
        studentRoster: isManagementRoster ? students.map(student => ({
          id: student.id,
          name: student.name,
          parent: student.parent,
          phone: student.phone,
          familyName: student.family.name,
          level: student.level,
          grade: student.grade,
          program: student.program,
          status: student.status,
          joined: student.joined.toISOString(),
          registrationPaid: student.registrationPaid,
          shirtDelivered: student.shirtDelivered,
          moduleDelivered: student.moduleDelivered,
          intensiveEnrolled: student.intensiveEnrolled,
          username: student.user?.username ?? null,
        })) : undefined,
        canCreateStudent: ["Data Murid", "Daftar Peserta"].includes(title) && (user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN),
        registrationPayments: pendingRegistrationPayments.map(payment => ({
          id: payment.id,
          label: `${payment.allocations.map(item => item.invoice.student.name).join(", ")} · pendaftaran ${payment.allocations.map(item => item.invoice.period).join(", ")} · ${money(payment.allocations.reduce((sum, item) => sum + item.amount, 0))} · ${date(payment.date)}`,
          proofName: payment.proofName,
          proofAvailable: Boolean(payment.proofName && payment.proofMimeType),
        })),
      };
    }

    if (title === "Tentor & Honor") {
      assertAllowed(user.role, [Role.SUPER_ADMIN, Role.ADMIN, Role.TUTOR], title);
      const [tutors, settings] = await Promise.all([
        featureModel.tutors(user.role === Role.TUTOR ? user.tutorId ?? "__unlinked__" : undefined),
        featureModel.settings(),
      ]);
      return {
        caption: `${tutors.length} tentor`,
        columns: ["Nama tentor", "Jenjang", "Kompetensi", "Jadwal aktif", "Sesi selesai", "Honor earned", "Dibayar", "Sisa"],
        rows: tutors.map(tutor => {
          const sessions = tutor.tutorSessions.length;
          const rate = tutor.level === "SD" ? settings?.sdTutorRate ?? 0 : settings?.smpTutorRate ?? 0;
          const earned = sessions * rate;
          const paid = tutor.payrolls.reduce((sum, payroll) => sum + payroll.amount, 0);
          return [
            tutor.name,
            tutor.level,
            tutor.competency,
            String(tutor.schedules.length),
            String(sessions),
            money(earned),
            money(paid),
            money(Math.max(0, earned - paid)),
          ];
        }),
        emptyMessage: noRecords("tentor"),
        canCreateTutor: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN,
        canPayTutor: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN,
      };
    }

    if (["Jadwal Pembelajaran", "Jadwal Saya", "Jadwal Belajar", "Kelas SD dan SMP"].includes(title)) {
      const schedules = await featureModel.schedules({
        ...tutorScope,
        ...studentScope,
      });
      const makeUps = title === "Jadwal Belajar" && user.studentId
        ? await featureModel.makeUpClasses(user.studentId)
        : [];
      const scheduleRows = schedules.map(schedule => [
        schedule.title,
        schedule.day,
        `${schedule.start}–${schedule.end}`,
        schedule.room,
        schedule.tutor.name,
        `${schedule.level}${schedule.grades.length ? ` · ${schedule.grades.join(", ")}` : ""}`,
        String(schedule.students.length),
      ]);
      scheduleRows.push(...makeUps.map(item => [
        `Kelas pengganti · ${item.schedule.title}`,
        item.schedule.day,
        `${date(item.date)} · ${item.schedule.start}–${item.schedule.end}`,
        item.room || item.schedule.room,
        item.schedule.tutor.name,
        `${item.schedule.level}`,
        label(item.status),
      ]));
      return {
        caption: `${schedules.length} jadwal · ${makeUps.length} kelas pengganti`,
        columns: ["Kelas", "Hari", "Waktu", "Ruang", "Tentor", "Jenjang / kelas", "Murid"],
        rows: scheduleRows,
        emptyMessage: noRecords("jadwal"),
        canManageSchedules: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN,
        canEnrollSchedules: user.role === Role.STUDENT,
      };
    }

    if (["Tagihan Saya", "Pembayaran"].includes(title) && user.role === Role.STUDENT) {
      const studentId = user.studentId ?? "__unlinked__";
      const [invoices, payments] = await Promise.all([
        featureModel.invoices(studentId),
        title === "Pembayaran" ? featureModel.payments(studentId) : Promise.resolve([]),
      ]);
      const isCandidate = invoices.some(invoice => invoice.student.status === "CANDIDATE");
      const invoiceOptions = invoices
        .map(invoice => ({
          id: invoice.id,
          label: `${[
            invoice.registration > 0 ? "Biaya pendaftaran" : "",
            invoice.tuition > 0 ? "SPP bulanan" : "",
            invoice.intensive > 0 ? "Program intensif" : "",
          ].filter(Boolean).join(" + ")} · ${invoice.period} · jatuh tempo ${date(invoice.dueDate)}`,
          outstanding: invoiceOutstanding(invoice),
          isRegistration: invoice.registration > 0,
        }))
        .filter(invoice => invoice.outstanding > 0 && (!isCandidate || invoice.isRegistration))
        .map(invoice => ({ id: invoice.id, label: invoice.label, outstanding: invoice.outstanding }));
      return {
        caption: `${invoices.length} tagihan`,
        columns: ["Periode", "Jatuh tempo", "SPP", "Diskon", "Intensif", "Pendaftaran", "Total", "Terbayar", "Status"],
        rows: invoices.map(invoice => {
          const total = Math.max(0, invoice.tuition - invoice.discount + invoice.intensive + invoice.registration);
          return [
            invoice.period,
            date(invoice.dueDate),
            money(invoice.tuition),
            money(invoice.discount),
            money(invoice.intensive),
            money(invoice.registration),
            money(total),
            money(invoice.paid),
            invoiceStatusLabel(invoice),
          ];
        }),
        emptyMessage: noRecords("tagihan"),
        paymentWorkflow: title === "Pembayaran"
          ? {
              isStudent: true,
              canRecordPayment: true,
              invoices: invoiceOptions,
              pendingPayments: [],
              paymentHistory: payments.map(payment => ({
                id: payment.id,
                date: date(payment.date),
                amount: payment.allocations.reduce((sum, allocation) => sum + allocation.amount, 0),
                method: payment.method,
                periods: [...new Set(payment.allocations.map(allocation => allocation.invoice.period))].join(", "),
                students: [...new Set(payment.allocations.map(allocation => allocation.invoice.student.name))].join(", "),
                status: payment.status,
                rejectionReason: payment.rejectionReason,
              })),
            }
          : undefined,
      };
    }

    if (title === "Pembayaran") {
      assertAllowed(user.role, managementRoles, title);
      const [payments, invoices] = await Promise.all([featureModel.payments(), featureModel.invoices()]);
      return {
        caption: `${payments.length} pembayaran`,
        columns: [],
        rows: [],
        showDataTable: false,
        emptyMessage: noRecords("pembayaran"),
        paymentWorkflow: {
          isStudent: false,
          canRecordPayment: user.role === Role.ADMIN,
          invoices: invoices.map(invoice => ({
            id: invoice.id,
            label: `${invoice.student.name} · ${[
              invoice.registration > 0 ? "Pendaftaran" : "",
              invoice.tuition > 0 ? "SPP" : "",
              invoice.intensive > 0 ? "Intensif" : "",
            ].filter(Boolean).join(" + ")} · ${invoice.period} · jatuh tempo ${date(invoice.dueDate)}`,
            outstanding: invoiceOutstanding(invoice),
          })).filter(invoice => invoice.outstanding > 0),
          invoiceLedger: invoices.map(invoice => {
            const total = Math.max(0, invoice.tuition - invoice.discount + invoice.intensive + invoice.registration);
            return {
              id: invoice.id,
              student: invoice.student.name,
              period: invoice.period,
              dueDate: date(invoice.dueDate),
              tuition: invoice.tuition,
              discount: invoice.discount,
              intensive: invoice.intensive,
              registration: invoice.registration,
              total,
              paid: invoice.paid,
              outstanding: invoiceOutstanding(invoice),
              status:               invoiceStatusLabel(invoice),
            };
          }),
          pendingPayments: payments
            .filter(payment => payment.status === "PENDING")
            .map(payment => ({
              id: payment.id,
              label: `${payment.allocations.map(item => item.invoice.student.name).join(", ") || "Murid"} · ${money(payment.amount)} · ${label(payment.method)} · ${date(payment.date)}`,
              proofName: payment.proofName,
              proofAvailable: Boolean(payment.proofName && payment.proofMimeType),
            })),
          paymentHistory: payments
            .filter(payment => payment.status !== "PENDING")
            .map(payment => ({
              id: payment.id,
              date: date(payment.date),
              amount: payment.amount,
              method: payment.method,
              periods: [...new Set(payment.allocations.map(item => item.invoice.period))].join(", "),
              students: [...new Set(payment.allocations.map(item => item.invoice.student.name))].join(", "),
              status: payment.status,
              rejectionReason: payment.rejectionReason,
            })),
        },
      };
    }

    if (title === "Absensi" || title === "Absensi Murid" || title === "Absensi Saya") {
      const attendance = await featureModel.attendance({ ...tutorScope, ...studentScope });
      return {
        caption: `${attendance.length} catatan`,
        columns: ["Tanggal", "Murid", "Kelas", "Tentor", "Status", "Catatan"],
        rows: attendance.map(item => [
          date(item.date),
          item.student.name,
          item.schedule.title,
          item.schedule.tutor.name,
          label(item.status),
          item.note || "—",
        ]),
        emptyMessage: noRecords("absensi"),
        canRecordAttendance: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN || user.role === Role.TUTOR,
      };
    }

    if (title === "Pengumuman Bimbel") {
      const announcements = await featureModel.announcements();
      return {
        caption: `${announcements.length} pengumuman`,
        columns: ["Judul", "Informasi", "Diterbitkan", "Berlaku sampai"],
        rows: announcements.map(item => [
          item.title,
          item.body,
          date(item.createdAt),
          date(item.expiresAt),
        ]),
        emptyMessage: "Belum ada pengumuman dari bimbel.",
      };
    }

    if (["Tryout & laporan", "Penilaian Murid", "Nilai Saya"].includes(title)) {
      const tryouts = await featureModel.tryouts({ ...tutorScope, ...studentScope });
      const deliveries = await featureModel.reportDeliveries({ ...tutorScope, ...studentScope });
      const rows = [
        ...tryouts.map(item => ["Tryout", item.student.name, item.period, item.subject, String(item.score), item.note || "—"]),
        ...deliveries.map(item => [
          "Laporan",
          item.student.name,
          item.period,
          item.channel || "—",
          label(item.status),
          date(item.preparedAt),
        ]),
      ];
      return {
        caption: `${tryouts.length} tryout · ${deliveries.length} laporan`,
        columns: ["Jenis", "Murid", "Periode", "Mapel / kanal", "Nilai / status", "Catatan / disiapkan"],
        rows,
        emptyMessage: noRecords("penilaian atau laporan"),
        canRecordTryout: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN || user.role === Role.TUTOR,
        canManageReports: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN,
      };
    }

    if (title === "Keuangan") {
      assertAllowed(user.role, managementRoles, title);
      const [payments, expenses, incomes] = await featureModel.finance();
      const incomeTotal = payments.reduce((sum, item) => sum + item.amount, 0) + incomes.reduce((sum, item) => sum + item.amount, 0);
      const activeExpenses = expenses.filter(item => item.status !== "void");
      const expenseTotal = activeExpenses.reduce((sum, item) => sum + item.amount, 0);
      const rows = [
        ...payments.map(item => [date(item.date), "Pembayaran terverifikasi", label(item.method), money(item.amount)]),
        ...incomes.map(item => [date(item.date), "Pendapatan lain", item.category, money(item.amount)]),
        ...activeExpenses.map(item => [date(item.date), "Pengeluaran", `${item.category}${item.proofName ? ` · ${item.proofName}` : ""}`, money(item.amount)]),
      ].sort((a, b) => b[0].localeCompare(a[0]));
      return {
        caption: `${rows.length} transaksi`,
        columns: ["Tanggal", "Jenis", "Kategori / tentor", "Jumlah"],
        rows,
        emptyMessage: noRecords("transaksi keuangan"),
        summary: [
          { label: "Pemasukan", value: money(incomeTotal) },
          { label: "Pengeluaran", value: money(expenseTotal) },
          { label: "Saldo", value: money(incomeTotal - expenseTotal) },
        ],
        canManageFinance: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN,
      };
    }

    if (title === "Laporan") {
      assertAllowed(user.role, managementRoles, title);
      const [students, schedules, invoices, deliveries] = await Promise.all([
        featureModel.students(),
        featureModel.schedules(),
        featureModel.invoices(),
        featureModel.reportDeliveries(),
      ]);
      return {
        caption: "Ringkasan laporan",
        columns: ["Kategori", "Jumlah"],
        rows: [
          ["Murid", String(students.length)],
          ["Jadwal aktif", String(schedules.length)],
          ["Tagihan", String(invoices.length)],
          ["Laporan akademik disiapkan", String(deliveries.length)],
        ],
        emptyMessage: "Belum ada data untuk laporan.",
        canManageReports: user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN,
      };
    }

    if (title === "Pengaturan Sistem") {
      const auditLogs = await featureModel.auditLogs();
      return {
        caption: `${auditLogs.length} catatan audit`,
        columns: ["Waktu", "Pengguna", "Aksi", "Detail"],
        rows: auditLogs.map(item => [
          date(item.at),
          item.actorName,
          item.action,
          item.details || "—",
        ]),
        emptyMessage: "Belum ada aktivitas penting yang tercatat.",
      };
    }

    return {
      caption: "Data",
      columns: [],
      rows: [],
      emptyMessage: noRecords(title),
    };
  },
};
