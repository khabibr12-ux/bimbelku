import "dotenv/config";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import {
  AccountStatus,
  AttendanceStatus,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
  Role,
  SchoolLevel,
  StudentStatus,
} from "@prisma/client";

type JsonRecord = Record<string, unknown>;

const prisma = new PrismaClient();
const collectionTables = [
  ["students", "students", "core_students"],
  ["tutors", "tutors", "core_tutors"],
  ["invoices", "invoices", "core_invoices"],
  ["payments", "payments", "core_payments"],
  ["schedules", "schedules", "core_schedules"],
  ["attendance", "attendance", "core_attendance"],
  ["tutorSessions", "tutor_sessions", null],
  ["makeUpClasses", "make_up_classes", null],
  ["tutorSubstitutions", "tutor_substitutions", null],
  ["scheduleHistory", "schedule_history", null],
  ["payrollPayments", "payroll_payments", null],
  ["otherIncome", "other_income", null],
  ["reportDeliveries", "report_deliveries", null],
  ["auditLogs", "audit_logs", null],
  ["expenses", "expenses", null],
  ["tryouts", "tryouts", null],
  ["activity", "activity", null],
] as const;

function object(value: unknown, description: string): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Payload ${description} bukan object yang valid.`);
  }
  return value as JsonRecord;
}

function string(value: unknown, fallback = ""): string {
  return value == null ? fallback : String(value);
}

function integer(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function boolean(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(item => String(item)) : [];
}

function requiredDate(value: unknown, description: string): Date {
  const result = value instanceof Date ? value : new Date(String(value ?? ""));
  if (Number.isNaN(result.getTime())) throw new Error(`Tanggal ${description} tidak valid pada data SQLite.`);
  return result;
}

function sqliteDate(value: number, description: string): Date {
  const timestamp = value < 1_000_000_000_000 ? value * 1000 : value;
  const result = new Date(timestamp);
  if (Number.isNaN(result.getTime())) throw new Error(`Tanggal ${description} tidak valid pada data SQLite.`);
  return result;
}

function role(value: unknown): Role {
  const roles: Record<string, Role> = {
    "Super Admin": Role.SUPER_ADMIN,
    Admin: Role.ADMIN,
    Tentor: Role.TUTOR,
    Murid: Role.STUDENT,
  };
  const mapped = roles[string(value)];
  if (!mapped) throw new Error("Ditemukan role akun SQLite yang tidak dikenal.");
  return mapped;
}

function accountStatus(value: unknown, suspended: unknown): AccountStatus {
  if (boolean(suspended) || value === "suspended") return AccountStatus.SUSPENDED;
  if (value === "pending") return AccountStatus.PENDING;
  return AccountStatus.ACTIVE;
}

function studentStatus(value: unknown): StudentStatus {
  switch (string(value).toLowerCase()) {
    case "calon":
    case "candidate":
      return StudentStatus.CANDIDATE;
    case "lulus":
    case "graduated":
      return StudentStatus.GRADUATED;
    case "nonaktif sementara":
    case "temporary_inactive":
      return StudentStatus.TEMPORARY_INACTIVE;
    default:
      return StudentStatus.ACTIVE;
  }
}

function paymentStatus(value: unknown): PaymentStatus {
  switch (string(value).toLowerCase()) {
    case "verified":
    case "terverifikasi":
      return PaymentStatus.VERIFIED;
    case "rejected":
    case "ditolak":
      return PaymentStatus.REJECTED;
    default:
      return PaymentStatus.PENDING;
  }
}

function invoiceStatus(value: unknown): InvoiceStatus {
  switch (string(value).toLowerCase()) {
    case "paid":
    case "lunas":
      return InvoiceStatus.PAID;
    case "partial":
    case "sebagian":
      return InvoiceStatus.PARTIAL;
    case "cancelled":
    case "dibatalkan":
      return InvoiceStatus.CANCELLED;
    default:
      return InvoiceStatus.UNPAID;
  }
}

function attendanceStatus(value: unknown): AttendanceStatus {
  switch (string(value).toLowerCase()) {
    case "hadir":
    case "present":
      return AttendanceStatus.PRESENT;
    case "izin":
    case "permit":
      return AttendanceStatus.PERMIT;
    case "sakit":
    case "sick":
      return AttendanceStatus.SICK;
    default:
      return AttendanceStatus.ABSENT;
  }
}

function level(value: unknown): SchoolLevel {
  return string(value).toUpperCase() === "SMP" ? SchoolLevel.SMP : SchoolLevel.SD;
}

function parsePayloadRows(database: DatabaseSync, table: string): JsonRecord[] {
  const rows = database.prepare(`SELECT payload FROM "${table}" ORDER BY position`).all() as Array<{ payload: string }>;
  return rows.map((row, index) => {
    try {
      return object(JSON.parse(row.payload), `${table}[${index}]`);
    } catch (error) {
      throw new Error(`Gagal membaca data ${table} urutan ${index + 1}: ${error instanceof Error ? error.message : "JSON tidak valid"}`);
    }
  });
}

function readLegacyState(database: DatabaseSync): JsonRecord {
  const settingsRow = database.prepare("SELECT payload FROM settings WHERE singleton = 1").get() as { payload: string } | undefined;
  if (!settingsRow) throw new Error("Data settings SQLite tidak ditemukan.");
  const state: JsonRecord = { settings: object(JSON.parse(settingsRow.payload), "settings") };
  for (const [property, table, coreTable] of collectionTables) {
    const legacyRows = parsePayloadRows(database, table);
    const coreRows = coreTable ? parsePayloadRows(database, coreTable) : [];
    state[property] = coreRows.length ? coreRows : legacyRows;
  }
  return state;
}

function settingData(settings: JsonRecord) {
  const tuitionRates = object(settings.tuitionRates, "settings.tuitionRates");
  const tutorRates = object(settings.tutorRates, "settings.tutorRates");
  const weeklyFrequency = object(settings.weeklyFrequency, "settings.weeklyFrequency");
  return {
    registrationFee: integer(settings.registrationFee, 100000),
    intensiveBilling: string(settings.intensiveBilling, "monthly"),
    schoolYear: string(settings.schoolYear, "2026/2027"),
    operatingDays: stringArray(settings.operatingDays),
    openingTime: string(settings.openingTime, "14:00"),
    closingTime: string(settings.closingTime, "20:00"),
    sessionMinutes: integer(settings.sessionMinutes, 90),
    roomCount: integer(settings.roomCount, 4),
    roomCapacity: integer(settings.roomCapacity, 12),
    sdTuition: integer(tuitionRates.SD, 200000),
    smpTuition: integer(tuitionRates.SMP, 275000),
    sdWeeklyFreq: integer(weeklyFrequency.SD, 2),
    smpWeeklyFreq: integer(weeklyFrequency.SMP, 3),
    sdTutorRate: integer(tutorRates.SD, 50000),
    smpTutorRate: integer(tutorRates.SMP, 60000),
  };
}

async function main() {
  const sourcePath = process.argv[2] || path.join(
    process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
    "Bimbelku",
    "bimbel.sqlite",
  );
  const database = new DatabaseSync(sourcePath, { readOnly: true });
  try {
    const state = readLegacyState(database);
    const rows = (name: string) => state[name] as JsonRecord[];
    const counts = Object.fromEntries(collectionTables.map(([property]) => [property, rows(property).length]));
    const studentIds = new Set(rows("students").map(item => string(item.id)));
    const tutorIds = new Set(rows("tutors").map(item => string(item.id)));
    const usernames = new Set<string>();

    const oldAccounts = database.prepare(`
      SELECT id, username, role, password_salt, password_hash, created_at,
             account_status, student_id, tutor_id, admin_suspended
      FROM auth_users ORDER BY created_at
    `).all() as Array<{
      id: string; username: string; role: string; password_salt: string; password_hash: string;
      created_at: number; account_status: string; student_id: string | null;
      tutor_id: string | null; admin_suspended: number;
    }>;
    const authEvents = database.prepare(`
      SELECT id, user_id, username, role, event_type, remote_address, created_at
      FROM auth_events ORDER BY id
    `).all() as Array<{
      id: number; user_id: string | null; username: string; role: string;
      event_type: string; remote_address: string | null; created_at: number;
    }>;
    const auditTrail = database.prepare(`
      SELECT id, actor_user_id, actor_username, actor_role, action, summary, remote_address, created_at
      FROM audit_trail ORDER BY id
    `).all() as Array<{
      id: number; actor_user_id: string | null; actor_username: string; actor_role: string;
      action: string; summary: string; remote_address: string | null; created_at: number;
    }>;
    counts.authEvents = authEvents.length;
    counts.auditTrail = auditTrail.length;
    for (const account of oldAccounts) {
      const normalized = account.username.trim().toLocaleLowerCase("en-US");
      if (usernames.has(normalized)) throw new Error("Username duplikat tanpa membocorkan nama akun; selesaikan duplikasi di SQLite terlebih dahulu.");
      usernames.add(normalized);
    }

    await prisma.$transaction(async tx => {
      const settings = object(state.settings, "settings");
      const importedSettings = settingData(settings);
      await tx.setting.upsert({
        where: { id: "default" },
        update: importedSettings,
        create: { id: "default", ...importedSettings },
      });

      for (const student of rows("students")) {
        const id = string(student.id);
        const familyId = string(student.familyId, `legacy-family-${id}`);
        const familyName = string(student.parent, `Keluarga ${string(student.name, id)}`);
        await tx.family.upsert({
          where: { id: familyId },
          update: { phone: string(student.phone) },
          create: { id: familyId, name: familyName, phone: string(student.phone) },
        });
        const studentData = {
          name: string(student.name, id),
          familyId,
          parent: string(student.parent),
          phone: string(student.phone),
          level: level(student.level),
          grade: string(student.grade),
          program: string(student.program, `Reguler ${string(student.level, "SD")}`),
          status: studentStatus(student.status),
          joined: requiredDate(student.joined, `joined murid ${id}`),
          registrationPaid: boolean(student.registrationPaid),
          shirtDelivered: boolean(student.shirtDelivered),
          moduleDelivered: boolean(student.moduleDelivered),
          intensiveEnrolled: boolean(student.intensiveEnrolled),
        };
        await tx.student.upsert({
          where: { id },
          update: studentData,
          create: { id, ...studentData },
        });
      }

      for (const tutor of rows("tutors")) {
        const id = string(tutor.id);
        const tutorData = {
          name: string(tutor.name, id),
          level: level(tutor.level),
          phone: string(tutor.phone),
          competency: string(tutor.competency),
          isSubstitute: boolean(tutor.isSubstitute),
        };
        await tx.tutor.upsert({ where: { id }, update: tutorData, create: { id, ...tutorData } });
      }

      for (const schedule of rows("schedules")) {
        const id = string(schedule.id);
        const tutorId = string(schedule.tutorId);
        if (!tutorIds.has(tutorId)) throw new Error(`Jadwal ${id} menunjuk tutor yang tidak ada di SQLite.`);
        const scheduleData = {
          title: string(schedule.title, id),
          level: level(schedule.level),
          day: string(schedule.day),
          start: string(schedule.start),
          end: string(schedule.end),
          room: string(schedule.room),
          tutorId,
          program: string(schedule.program, "Reguler"),
          intensiveMonths: Array.isArray(schedule.intensiveMonths) ? schedule.intensiveMonths.map(value => integer(value)) : [],
          grades: stringArray(schedule.grades),
          frequency: schedule.frequency == null ? null : String(schedule.frequency),
        };
        await tx.schedule.upsert({ where: { id }, update: scheduleData, create: { id, ...scheduleData } });
        await tx.scheduleStudent.deleteMany({ where: { scheduleId: id } });
        const scheduleStudentIds = Array.isArray(schedule.studentIds)
          ? schedule.studentIds.map(value => String(value)).filter(studentId => studentIds.has(studentId))
          : [];
        if (scheduleStudentIds.length) {
          await tx.scheduleStudent.createMany({
            data: scheduleStudentIds.map(studentId => ({ scheduleId: id, studentId })),
            skipDuplicates: true,
          });
        }
      }

      for (const invoice of rows("invoices")) {
        const id = string(invoice.id);
        const studentId = string(invoice.studentId);
        if (!studentIds.has(studentId)) throw new Error(`Tagihan ${id} menunjuk murid yang tidak ada di SQLite.`);
        const invoiceData = {
          studentId,
          period: string(invoice.period),
          tuition: integer(invoice.tuition),
          discount: integer(invoice.discount),
          intensive: integer(invoice.intensive),
          registration: integer(invoice.registration),
          dueDate: requiredDate(invoice.dueDate, `dueDate tagihan ${id}`),
          paid: integer(invoice.paid),
          status: invoiceStatus(invoice.status),
          createdAt: requiredDate(invoice.created, `created tagihan ${id}`),
        };
        await tx.invoice.upsert({ where: { id }, update: invoiceData, create: { id, ...invoiceData } });
      }

      for (const account of oldAccounts) {
        const linkedStudent = account.student_id && studentIds.has(account.student_id) ? account.student_id : null;
        const linkedTutor = account.tutor_id && tutorIds.has(account.tutor_id) ? account.tutor_id : null;
        const createdAtValue = Number(account.created_at);
        const createdAt = new Date(createdAtValue < 1_000_000_000_000 ? createdAtValue * 1000 : createdAtValue);
        const userData = {
          username: account.username,
          password: `scrypt$${account.password_salt}$${account.password_hash}`,
          role: role(account.role),
          status: accountStatus(account.account_status, account.admin_suspended),
          studentId: linkedStudent,
          tutorId: linkedTutor,
          createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
        };
        await tx.user.upsert({
          where: { id: account.id },
          update: userData,
          create: { id: account.id, ...userData },
        });
      }

      for (const payment of rows("payments")) {
        const id = string(payment.id);
        const method = ["tunai", "cash"].includes(string(payment.method).toLowerCase())
          ? PaymentMethod.CASH
          : PaymentMethod.TRANSFER;
        const paymentData = {
          amount: integer(payment.amount),
          method,
          date: requiredDate(payment.date, `tanggal pembayaran ${id}`),
          status: paymentStatus(payment.status),
          note: payment.note == null ? null : String(payment.note),
          proofName: payment.proofName == null ? null : String(payment.proofName),
          verifiedAt: payment.verifiedAt ? requiredDate(payment.verifiedAt, `verifiedAt pembayaran ${id}`) : null,
          rejectedAt: payment.rejectedAt ? requiredDate(payment.rejectedAt, `rejectedAt pembayaran ${id}`) : null,
          rejectionReason: payment.rejectionReason == null ? null : String(payment.rejectionReason),
        };
        await tx.payment.upsert({ where: { id }, update: paymentData, create: { id, ...paymentData } });
        await tx.paymentAllocation.deleteMany({ where: { paymentId: id } });
        const allocations = Array.isArray(payment.allocations) && payment.allocations.length
          ? payment.allocations.map(value => object(value, `payment ${id} allocation`))
          : payment.invoiceId ? [{ invoiceId: payment.invoiceId, amount: payment.amount }] : [];
        for (const allocation of allocations) {
          const invoiceId = string(allocation.invoiceId);
          if (!invoiceId) continue;
          await tx.paymentAllocation.upsert({
            where: { paymentId_invoiceId: { paymentId: id, invoiceId } },
            update: { amount: integer(allocation.amount) },
            create: { paymentId: id, invoiceId, amount: integer(allocation.amount) },
          });
        }
      }

      for (const attendance of rows("attendance")) {
        const id = string(attendance.id);
        const attendanceData = {
          scheduleId: string(attendance.scheduleId),
          studentId: string(attendance.studentId),
          date: requiredDate(attendance.date, `tanggal absensi ${id}`),
          status: attendanceStatus(attendance.status),
          note: attendance.note == null ? null : String(attendance.note),
        };
        await tx.attendance.upsert({ where: { id }, update: attendanceData, create: { id, ...attendanceData } });
      }

      for (const session of rows("tutorSessions")) {
        const id = string(session.id);
        const data = {
          scheduleId: string(session.scheduleId),
          tutorId: string(session.tutorId),
          date: requiredDate(session.date, `tanggal sesi tentor ${id}`),
          status: string(session.status),
          level: session.level == null ? null : level(session.level),
        };
        await tx.tutorSession.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const makeup of rows("makeUpClasses")) {
        const id = string(makeup.id);
        const data = {
          leaveId: makeup.leaveId == null ? null : String(makeup.leaveId),
          scheduleId: string(makeup.scheduleId),
          studentId: string(makeup.studentId),
          date: requiredDate(makeup.date, `tanggal kelas pengganti ${id}`),
          room: makeup.room == null ? null : String(makeup.room),
          status: string(makeup.status, "scheduled"),
        };
        await tx.makeUpClass.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const substitution of rows("tutorSubstitutions")) {
        const id = string(substitution.id);
        const data = {
          scheduleId: string(substitution.scheduleId),
          currentTutorId: string(substitution.originalTutorId ?? substitution.currentTutorId),
          candidateTutorId: string(substitution.replacementTutorId ?? substitution.candidateTutorId),
          status: string(substitution.status),
          requestedAt: substitution.requestedAt ? requiredDate(substitution.requestedAt, `permintaan pengganti ${id}`) : null,
          confirmedAt: substitution.confirmedAt ? requiredDate(substitution.confirmedAt, `konfirmasi pengganti ${id}`) : null,
        };
        await tx.tutorSubstitution.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const history of rows("scheduleHistory")) {
        const id = string(history.id);
        const before = object(history.before, `riwayat jadwal ${id}.before`);
        const after = object(history.after, `riwayat jadwal ${id}.after`);
        const data = {
          scheduleId: string(history.scheduleId),
          at: requiredDate(history.changedAt ?? history.at, `riwayat jadwal ${id}`),
          actor: string(history.actor, "Admin"),
          before: before as Prisma.InputJsonValue,
          after: after as Prisma.InputJsonValue,
        };
        await tx.scheduleHistory.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const item of rows("tryouts")) {
        const id = string(item.id);
        const data = {
          studentId: string(item.studentId),
          period: string(item.period),
          subject: string(item.subject),
          score: integer(item.score),
          note: item.note == null ? null : String(item.note),
        };
        await tx.tryout.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const item of rows("expenses")) {
        const id = string(item.id);
        const data = {
          date: requiredDate(item.date, `tanggal pengeluaran ${id}`),
          category: string(item.category),
          description: string(item.description),
          amount: integer(item.amount),
          proofName: item.proofName == null ? null : String(item.proofName),
          status: string(item.status, "paid"),
          payrollPaymentId: item.payrollPaymentId == null ? null : String(item.payrollPaymentId),
        };
        await tx.expense.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const item of rows("otherIncome")) {
        const id = string(item.id);
        const data = {
          date: requiredDate(item.date, `tanggal pendapatan ${id}`),
          category: string(item.category),
          description: string(item.description),
          amount: integer(item.amount),
          proofName: item.proofName == null ? null : String(item.proofName),
        };
        await tx.otherIncome.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const item of rows("payrollPayments")) {
        const id = string(item.id);
        const data = {
          tutorId: string(item.tutorId),
          period: string(item.period),
          sessions: integer(item.sessions),
          amount: integer(item.amount),
          date: requiredDate(item.date, `tanggal honor ${id}`),
          status: string(item.status, "paid"),
        };
        await tx.payrollPayment.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const item of rows("reportDeliveries")) {
        const id = string(item.id);
        const data = {
          studentId: string(item.studentId),
          period: string(item.period),
          channel: item.channel == null ? null : String(item.channel),
          status: string(item.status),
          preparedAt: item.preparedAt ? requiredDate(item.preparedAt, `preparedAt laporan ${id}`) : null,
          sentAt: item.sentAt ? requiredDate(item.sentAt, `sentAt laporan ${id}`) : null,
        };
        await tx.reportDelivery.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const item of rows("auditLogs")) {
        const id = string(item.id);
        const actorName = string(item.actor, "Sistem");
        const data = {
          actorName,
          action: string(item.action),
          details: item.details == null ? null : typeof item.details === "string" ? item.details : JSON.stringify(item.details),
          at: requiredDate(item.at, `waktu audit ${id}`),
        };
        await tx.auditLog.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const [index, item] of rows("activity").entries()) {
        const id = string(item.id, `activity-${index}`);
        const data = { icon: string(item.icon), text: string(item.text), time: string(item.time) };
        await tx.activity.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const event of authEvents) {
        const id = `legacy-auth-${event.id}`;
        const data = {
          userId: event.user_id,
          username: event.username,
          role: event.role,
          eventType: event.event_type,
          remoteAddress: event.remote_address,
          createdAt: sqliteDate(event.created_at, `auth event ${event.id}`),
        };
        await tx.authEvent.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      for (const entry of auditTrail) {
        const id = `legacy-audit-${entry.id}`;
        const data = {
          actorUserId: entry.actor_user_id,
          actorUsername: entry.actor_username,
          actorRole: entry.actor_role,
          action: entry.action,
          summary: entry.summary,
          remoteAddress: entry.remote_address,
          createdAt: sqliteDate(entry.created_at, `audit trail ${entry.id}`),
        };
        await tx.legacyAuditTrail.upsert({ where: { id }, update: data, create: { id, ...data } });
      }

      await tx.legacySnapshot.upsert({
        where: { id: "sqlite-main" },
        update: { source: "SQLite Bimbelku", payload: state as Prisma.InputJsonValue, importedAt: new Date() },
        create: { id: "sqlite-main", source: "SQLite Bimbelku", payload: state as Prisma.InputJsonValue },
      });
    }, { maxWait: 20_000, timeout: 120_000 });

    const ids = (name: string) => rows(name).map(item => string(item.id));
    const importedScheduleIds = ids("schedules");
    const importedPaymentIds = ids("payments");
    const importedFamilyIds = [...new Set(rows("students").map(student => string(student.familyId, `legacy-family-${string(student.id)}`)))];
    const verification = {
      students: await prisma.student.count({ where: { id: { in: ids("students") } } }),
      tutors: await prisma.tutor.count({ where: { id: { in: ids("tutors") } } }),
      schedules: await prisma.schedule.count({ where: { id: { in: importedScheduleIds } } }),
      scheduleEnrollments: await prisma.scheduleStudent.count({ where: { scheduleId: { in: importedScheduleIds } } }),
      invoices: await prisma.invoice.count({ where: { id: { in: ids("invoices") } } }),
      payments: await prisma.payment.count({ where: { id: { in: importedPaymentIds } } }),
      paymentAllocations: await prisma.paymentAllocation.count({ where: { paymentId: { in: importedPaymentIds } } }),
      users: await prisma.user.count({ where: { id: { in: oldAccounts.map(account => account.id) } } }),
      attendance: await prisma.attendance.count({ where: { id: { in: ids("attendance") } } }),
      tryouts: await prisma.tryout.count({ where: { id: { in: ids("tryouts") } } }),
      expenses: await prisma.expense.count({ where: { id: { in: ids("expenses") } } }),
      otherIncome: await prisma.otherIncome.count({ where: { id: { in: ids("otherIncome") } } }),
      payrollPayments: await prisma.payrollPayment.count({ where: { id: { in: ids("payrollPayments") } } }),
      reportDeliveries: await prisma.reportDelivery.count({ where: { id: { in: ids("reportDeliveries") } } }),
      auditLogs: await prisma.auditLog.count({ where: { id: { in: ids("auditLogs") } } }),
      activity: await prisma.activity.count({ where: { id: { in: rows("activity").map((item, index) => string(item.id, `activity-${index}`)) } } }),
      authEvents: await prisma.authEvent.count({ where: { id: { in: authEvents.map(event => `legacy-auth-${event.id}`) } } }),
      auditTrail: await prisma.legacyAuditTrail.count({ where: { id: { in: auditTrail.map(entry => `legacy-audit-${entry.id}`) } } }),
      families: await prisma.family.count({ where: { id: { in: importedFamilyIds } } }),
      snapshot: await prisma.legacySnapshot.count({ where: { id: "sqlite-main" } }),
    };
    const expected = {
      students: rows("students").length,
      tutors: rows("tutors").length,
      schedules: rows("schedules").length,
      scheduleEnrollments: new Set(rows("schedules").flatMap(schedule =>
        (Array.isArray(schedule.studentIds) ? schedule.studentIds.map(String) : [])
          .filter(studentId => studentIds.has(studentId))
          .map(studentId => `${string(schedule.id)}:${studentId}`),
      )).size,
      invoices: rows("invoices").length,
      payments: rows("payments").length,
      paymentAllocations: rows("payments").reduce((total, payment) => total + (
        Array.isArray(payment.allocations) && payment.allocations.length
          ? payment.allocations.length
          : payment.invoiceId ? 1 : 0
      ), 0),
      users: oldAccounts.length,
      attendance: rows("attendance").length,
      tryouts: rows("tryouts").length,
      expenses: rows("expenses").length,
      otherIncome: rows("otherIncome").length,
      payrollPayments: rows("payrollPayments").length,
      reportDeliveries: rows("reportDeliveries").length,
      auditLogs: rows("auditLogs").length,
      activity: rows("activity").length,
      authEvents: authEvents.length,
      auditTrail: auditTrail.length,
      families: importedFamilyIds.length,
      snapshot: 1,
    };
    for (const [name, expectedCount] of Object.entries(expected)) {
      if (verification[name as keyof typeof verification] !== expectedCount) {
        throw new Error(`Verifikasi migrasi gagal pada ${name}: jumlah sumber dan tujuan berbeda.`);
      }
    }

    console.log(JSON.stringify({ source: sourcePath, imported: counts, accounts: oldAccounts.length, verified: verification }, null, 2));
  } finally {
    database.close();
  }
}

main()
  .catch(error => {
    console.error(error instanceof Error ? error.message : "Migrasi SQLite gagal.");
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
