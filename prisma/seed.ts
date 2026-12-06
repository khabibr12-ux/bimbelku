import "dotenv/config";
import {
  AccountStatus,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  Role,
  SchoolLevel,
  StudentStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const families = [
  { id: "kel-01", name: "Keluarga Putri", phone: "081234567801" },
  { id: "kel-02", name: "Keluarga Pratama", phone: "081234567802" },
  { id: "kel-03", name: "Keluarga Maharani", phone: "081234567803" },
  { id: "kel-04", name: "Keluarga Ramadhan", phone: "081234567804" },
  { id: "kel-05", name: "Keluarga Safitri", phone: "081234567805" },
];

const students: Array<{
  id: string;
  name: string;
  familyId: string;
  parent: string;
  phone: string;
  level: SchoolLevel;
  grade: string;
  program: string;
  status: StudentStatus;
  joined: string;
  registrationPaid: boolean;
  shirtDelivered: boolean;
  moduleDelivered: boolean;
  intensiveEnrolled: boolean;
}> = [
  { id: "m-1001", name: "Nadia Putri", familyId: "kel-01", parent: "Rina Putri", phone: "081234567801", level: SchoolLevel.SD, grade: "5", program: "Reguler SD", status: StudentStatus.ACTIVE, joined: "2026-07-12", registrationPaid: true, shirtDelivered: true, moduleDelivered: true, intensiveEnrolled: false },
  { id: "m-1002", name: "Rafi Putra", familyId: "kel-01", parent: "Rina Putri", phone: "081234567801", level: SchoolLevel.SMP, grade: "7", program: "Reguler SMP", status: StudentStatus.ACTIVE, joined: "2026-08-03", registrationPaid: true, shirtDelivered: true, moduleDelivered: true, intensiveEnrolled: false },
  { id: "m-1003", name: "Dimas Pratama", familyId: "kel-02", parent: "Budi Pratama", phone: "081234567802", level: SchoolLevel.SD, grade: "6", program: "Reguler SD", status: StudentStatus.ACTIVE, joined: "2026-06-18", registrationPaid: true, shirtDelivered: false, moduleDelivered: true, intensiveEnrolled: false },
  { id: "m-1004", name: "Keisha Maharani", familyId: "kel-03", parent: "Dewi Maharani", phone: "081234567803", level: SchoolLevel.SMP, grade: "9", program: "Reguler SMP", status: StudentStatus.ACTIVE, joined: "2026-05-22", registrationPaid: true, shirtDelivered: true, moduleDelivered: true, intensiveEnrolled: false },
  { id: "m-1005", name: "Fajar Ramadhan", familyId: "kel-04", parent: "Santi Ramadhan", phone: "081234567804", level: SchoolLevel.SD, grade: "4", program: "Reguler SD", status: StudentStatus.CANDIDATE, joined: new Date().toISOString().slice(0, 10), registrationPaid: false, shirtDelivered: false, moduleDelivered: false, intensiveEnrolled: false },
  { id: "m-1006", name: "Alya Safitri", familyId: "kel-05", parent: "Maya Safitri", phone: "081234567805", level: SchoolLevel.SMP, grade: "8", program: "Reguler SMP", status: StudentStatus.ACTIVE, joined: "2026-09-11", registrationPaid: true, shirtDelivered: true, moduleDelivered: true, intensiveEnrolled: false },
];

const tutors: Array<{
  id: string;
  name: string;
  level: SchoolLevel;
  phone: string;
  competency: string;
  isSubstitute: boolean;
}> = [
  { id: "t-01", name: "Andi Wijaya", level: SchoolLevel.SD, phone: "081298765401", competency: "Matematika, IPA", isSubstitute: false },
  { id: "t-02", name: "Siska Lestari", level: SchoolLevel.SMP, phone: "081298765402", competency: "Matematika, Fisika", isSubstitute: false },
  { id: "t-03", name: "Bambang Hadi", level: SchoolLevel.SD, phone: "081298765403", competency: "Bahasa Indonesia, IPA", isSubstitute: false },
  { id: "t-04", name: "Putri Amalia", level: SchoolLevel.SMP, phone: "081298765404", competency: "Bahasa Inggris, Biologi", isSubstitute: false },
  { id: "t-05", name: "Dewi Kartika", level: SchoolLevel.SD, phone: "081298765405", competency: "Matematika, IPA, Bahasa Indonesia", isSubstitute: true },
  { id: "t-06", name: "Rizky Maulana", level: SchoolLevel.SMP, phone: "081298765406", competency: "Matematika, Fisika, Bahasa Inggris, Biologi", isSubstitute: true },
];

const schedules: Array<{
  id: string;
  title: string;
  level: SchoolLevel;
  day: string;
  start: string;
  end: string;
  room: string;
  tutorId: string;
  studentIds: string[];
}> = [
  { id: "J-01", title: "Matematika SD Kelas 5–6", level: SchoolLevel.SD, day: "Senin", start: "14:00", end: "15:30", room: "Ruang 1", tutorId: "t-01", studentIds: ["m-1001", "m-1003"] },
  { id: "J-02", title: "Matematika SMP Kelas 7–8", level: SchoolLevel.SMP, day: "Senin", start: "15:30", end: "17:00", room: "Ruang 2", tutorId: "t-02", studentIds: ["m-1002", "m-1006"] },
  { id: "J-03", title: "IPA SD Kelas 6", level: SchoolLevel.SD, day: "Selasa", start: "16:00", end: "17:30", room: "Ruang 1", tutorId: "t-03", studentIds: ["m-1003"] },
  { id: "J-04", title: "Bahasa Inggris SMP Kelas 9", level: SchoolLevel.SMP, day: "Rabu", start: "17:00", end: "18:30", room: "Ruang 3", tutorId: "t-04", studentIds: ["m-1004"] },
  { id: "J-05", title: "Matematika SD Kelas 5", level: SchoolLevel.SD, day: "Kamis", start: "14:00", end: "15:30", room: "Ruang 1", tutorId: "t-01", studentIds: ["m-1001"] },
  { id: "J-06", title: "Fisika SMP Kelas 8", level: SchoolLevel.SMP, day: "Jumat", start: "18:30", end: "20:00", room: "Ruang 4", tutorId: "t-02", studentIds: ["m-1006"] },
  { id: "J-07", title: "Bahasa Inggris SMP Kelas 7–8", level: SchoolLevel.SMP, day: "Selasa", start: "17:30", end: "19:00", room: "Ruang 2", tutorId: "t-04", studentIds: ["m-1002", "m-1006"] },
  { id: "J-08", title: "Matematika SMP Kelas 7 & 9", level: SchoolLevel.SMP, day: "Kamis", start: "17:30", end: "19:00", room: "Ruang 2", tutorId: "t-02", studentIds: ["m-1002", "m-1004"] },
  { id: "J-09", title: "Biologi SMP Kelas 9", level: SchoolLevel.SMP, day: "Jumat", start: "16:00", end: "17:30", room: "Ruang 3", tutorId: "t-04", studentIds: ["m-1004"] },
];

const invoices: Array<{
  id: string;
  studentId: string;
  period: string;
  tuition: number;
  discount: number;
  intensive: number;
  registration: number;
  dueDate: string;
  paid: number;
  status: InvoiceStatus;
  createdAt: string;
}> = [
  { id: "INV-2610-001", studentId: "m-1001", period: "2026-10", tuition: 200000, discount: 0, intensive: 0, registration: 0, dueDate: "2026-10-10", paid: 200000, status: InvoiceStatus.PAID, createdAt: "2026-10-01" },
  { id: "INV-2611-001", studentId: "m-1001", period: "2026-11", tuition: 200000, discount: 0, intensive: 0, registration: 0, dueDate: "2026-11-10", paid: 50000, status: InvoiceStatus.PARTIAL, createdAt: "2026-11-01" },
  { id: "INV-2610-002", studentId: "m-1002", period: "2026-10", tuition: 275000, discount: 27500, intensive: 0, registration: 0, dueDate: "2026-10-10", paid: 0, status: InvoiceStatus.UNPAID, createdAt: "2026-10-01" },
  { id: "INV-2611-002", studentId: "m-1002", period: "2026-11", tuition: 275000, discount: 27500, intensive: 0, registration: 0, dueDate: "2026-11-10", paid: 0, status: InvoiceStatus.UNPAID, createdAt: "2026-11-01" },
  { id: "INV-2611-003", studentId: "m-1003", period: "2026-11", tuition: 200000, discount: 0, intensive: 0, registration: 0, dueDate: "2026-11-10", paid: 200000, status: InvoiceStatus.PAID, createdAt: "2026-11-01" },
  { id: "INV-2611-004", studentId: "m-1004", period: "2026-11", tuition: 275000, discount: 0, intensive: 0, registration: 0, dueDate: "2026-11-10", paid: 0, status: InvoiceStatus.UNPAID, createdAt: "2026-11-01" },
  { id: "INV-2611-005", studentId: "m-1006", period: "2026-11", tuition: 275000, discount: 0, intensive: 0, registration: 0, dueDate: "2026-11-10", paid: 275000, status: InvoiceStatus.PAID, createdAt: "2026-11-01" },
];

const payments: Array<{
  id: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  note: string;
}> = [
  { id: "PAY-001", invoiceId: "INV-2610-001", amount: 200000, method: PaymentMethod.TRANSFER, date: "2026-10-08", note: "Transfer BCA" },
  { id: "PAY-002", invoiceId: "INV-2611-001", amount: 50000, method: PaymentMethod.TRANSFER, date: "2026-11-09", note: "Pembayaran sebagian" },
  { id: "PAY-003", invoiceId: "INV-2611-003", amount: 200000, method: PaymentMethod.CASH, date: "2026-11-08", note: "Diterima admin" },
  { id: "PAY-004", invoiceId: "INV-2611-005", amount: 275000, method: PaymentMethod.TRANSFER, date: "2026-11-07", note: "Transfer BNI" },
];

const expenses = [
  { id: "EXP-001", date: "2026-11-02", category: "Listrik & air", description: "Tagihan bulanan", amount: 650000 },
  { id: "EXP-002", date: "2026-11-05", category: "Perlengkapan", description: "Alat tulis kelas", amount: 275000 },
  { id: "EXP-003", date: "2026-11-10", category: "Honor tentor", description: "Honor sesi minggu pertama", amount: 900000 },
];

const tryouts = [
  { id: "TR-001", studentId: "m-1001", period: "2026-11", subject: "Matematika", score: 88, note: "Pemahaman konsep sangat baik." },
  { id: "TR-002", studentId: "m-1002", period: "2026-11", subject: "Matematika", score: 82, note: "Perlu latihan soal cerita." },
  { id: "TR-003", studentId: "m-1004", period: "2026-11", subject: "Bahasa Inggris", score: 91, note: "Kosakata dan grammar meningkat." },
];

const activities = [
  { id: "ACT-001", icon: "✓", text: "Andi Wijaya mengonfirmasi kehadiran kelas Matematika SD.", time: "Hari ini, 09:42" },
  { id: "ACT-002", icon: "↗", text: "Pembayaran SPP Nadia Putri berhasil diverifikasi.", time: "Hari ini, 08:15" },
  { id: "ACT-003", icon: "+", text: "Murid baru Fajar Ramadhan ditambahkan.", time: "Kemarin, 15:20" },
];

async function main() {
  await prisma.setting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      registrationFee: 100000,
      intensiveBilling: "monthly",
      schoolYear: "2026/2027",
      operatingDays: ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
      openingTime: "14:00",
      closingTime: "20:00",
      sessionMinutes: 90,
      roomCount: 4,
      roomCapacity: 12,
      sdTuition: 200000,
      smpTuition: 275000,
      sdWeeklyFreq: 2,
      smpWeeklyFreq: 3,
      sdTutorRate: 50000,
      smpTutorRate: 60000,
    },
  });

  for (const family of families) {
    await prisma.family.upsert({ where: { id: family.id }, update: {}, create: family });
  }

  for (const student of students) {
    await prisma.student.upsert({
      where: { id: student.id },
      update: {},
      create: { ...student, joined: new Date(student.joined) },
    });
  }

  for (const tutor of tutors) {
    await prisma.tutor.upsert({ where: { id: tutor.id }, update: {}, create: tutor });
  }

  for (const schedule of schedules) {
    const { studentIds, ...scheduleData } = schedule;
    await prisma.schedule.upsert({
      where: { id: schedule.id },
      update: {},
      create: scheduleData,
    });

    for (const studentId of studentIds) {
      await prisma.scheduleStudent.upsert({
        where: { scheduleId_studentId: { scheduleId: schedule.id, studentId } },
        update: {},
        create: { scheduleId: schedule.id, studentId },
      });
    }
  }

  for (const invoice of invoices) {
    await prisma.invoice.upsert({
      where: { id: invoice.id },
      update: {},
      create: {
        ...invoice,
        dueDate: new Date(invoice.dueDate),
        createdAt: new Date(invoice.createdAt),
      },
    });
  }

  for (const payment of payments) {
    await prisma.payment.upsert({
      where: { id: payment.id },
      update: {},
      create: {
        id: payment.id,
        amount: payment.amount,
        method: payment.method,
        date: new Date(payment.date),
        status: PaymentStatus.VERIFIED,
        note: payment.note,
      },
    });

    await prisma.paymentAllocation.upsert({
      where: { paymentId_invoiceId: { paymentId: payment.id, invoiceId: payment.invoiceId } },
      update: {},
      create: { paymentId: payment.id, invoiceId: payment.invoiceId, amount: payment.amount },
    });
  }

  for (const expense of expenses) {
    await prisma.expense.upsert({
      where: { id: expense.id },
      update: {},
      create: { ...expense, date: new Date(expense.date) },
    });
  }

  for (const tryout of tryouts) {
    await prisma.tryout.upsert({ where: { id: tryout.id }, update: {}, create: tryout });
  }

  for (const activity of activities) {
    await prisma.activity.upsert({ where: { id: activity.id }, update: {}, create: activity });
  }

  const accounts: Array<{ usernameEnv: string; username: string; role: Role; studentId?: string; tutorId?: string; familyId?: string }> = [
    { usernameEnv: "SEED_SUPER_ADMIN_PASSWORD", username: "owner", role: Role.SUPER_ADMIN },
    { usernameEnv: "SEED_ADMIN_PASSWORD", username: "admin", role: Role.ADMIN },
    { usernameEnv: "SEED_TUTOR_PASSWORD", username: "tentor", role: Role.TUTOR, tutorId: "t-01" },
    { usernameEnv: "SEED_STUDENT_PASSWORD", username: "murid", role: Role.STUDENT, studentId: "m-1001" },
    { usernameEnv: "SEED_PARENT_PASSWORD", username: "orangtua", role: Role.PARENT, familyId: "kel-01" },
  ];

  for (const account of accounts) {
    const password = process.env[account.usernameEnv];
    if (!password) continue;
    await prisma.user.upsert({
      where: { username: account.username },
      update: {},
      create: {
        username: account.username,
        password: await bcrypt.hash(password, 12),
        role: account.role,
        status: AccountStatus.ACTIVE,
        studentId: account.studentId,
        tutorId: account.tutorId,
        familyId: account.familyId,
      },
    });
  }

  console.log("Seed data demo selesai.");
  console.log("Gunakan SEED_*_PASSWORD pada .env sebelum menjalankan seed.");
}

main()
  .catch(error => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
