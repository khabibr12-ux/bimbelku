import "dotenv/config";
import fs from "node:fs";
import { PrismaClient, SchoolLevel, StudentStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Gunakan: npm run migrate:backup -- <file-cadangan.json>");
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!state.settings || !Array.isArray(state.students) || !Array.isArray(state.invoices)) {
    throw new Error("Format cadangan lama tidak dikenali.");
  }

  await prisma.setting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      registrationFee: Number(state.settings.registrationFee || 100000),
      intensiveBilling: "monthly",
      schoolYear: String(state.settings.schoolYear || "2026/2027"),
      operatingDays: state.settings.operatingDays || [],
      openingTime: state.settings.openingTime || "14:00",
      closingTime: state.settings.closingTime || "20:00",
      sessionMinutes: Number(state.settings.sessionMinutes || 90),
      roomCount: Number(state.settings.roomCount || 4),
      roomCapacity: Number(state.settings.roomCapacity || 12),
      sdTuition: Number(state.settings.tuitionRates?.SD || 200000),
      smpTuition: Number(state.settings.tuitionRates?.SMP || 275000),
      sdWeeklyFreq: Number(state.settings.weeklyFrequency?.SD || 2),
      smpWeeklyFreq: Number(state.settings.weeklyFrequency?.SMP || 3),
      sdTutorRate: Number(state.settings.tutorRates?.SD || 50000),
      smpTutorRate: Number(state.settings.tutorRates?.SMP || 60000),
    },
  });

  for (const student of state.students) {
    const family = await prisma.family.upsert({
      where: { id: String(student.familyId) },
      update: { phone: String(student.phone || "") },
      create: { id: String(student.familyId), name: `Keluarga ${student.parent || student.name}`, phone: String(student.phone || "") },
    });
    await prisma.student.upsert({
      where: { id: String(student.id) },
      update: {},
      create: {
        id: String(student.id),
        name: String(student.name),
        familyId: family.id,
        parent: String(student.parent || ""),
        phone: String(student.phone || ""),
        level: student.level === "SMP" ? SchoolLevel.SMP : SchoolLevel.SD,
        grade: String(student.grade),
        program: String(student.program || `Reguler ${student.level}`),
        status: student.status === "Calon" ? StudentStatus.CANDIDATE : student.status === "Lulus" ? StudentStatus.GRADUATED : student.status === "Nonaktif sementara" ? StudentStatus.TEMPORARY_INACTIVE : StudentStatus.ACTIVE,
        joined: new Date(student.joined || new Date()),
        registrationPaid: Boolean(student.registrationPaid),
        shirtDelivered: Boolean(student.shirtDelivered),
        moduleDelivered: Boolean(student.moduleDelivered),
        intensiveEnrolled: Boolean(student.intensiveEnrolled),
      },
    });
  }
  console.log(`Migrasi cadangan selesai: ${state.students.length} murid diproses.`);
}

main().catch(error => { console.error(error); process.exit(1); }).finally(() => prisma.$disconnect());
