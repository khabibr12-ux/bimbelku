import { Prisma, SchoolLevel, StudentStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createStudentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  parent: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(24).refine(value => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }),
  level: z.enum(["SD", "SMP"]),
  grade: z.coerce.number().int(),
  familyId: z.string().trim().max(100).optional().default(""),
  program: z.enum(["Reguler", "Intensif Ujian"]),
  status: z.enum(["Calon", "Aktif", "Nonaktif sementara", "Lulus"]),
  shirtDelivered: z.boolean().optional().default(false),
  moduleDelivered: z.boolean().optional().default(false),
}).strict();

const updateStudentSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(2).max(100).optional(),
  parent: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(24).refine(value => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }).optional(),
  level: z.enum(["SD", "SMP"]).optional(),
  grade: z.coerce.number().int().min(4).max(9).optional(),
  status: z.enum(["Calon", "Aktif", "Nonaktif sementara", "Lulus"]).optional(),
  intensiveEnrolled: z.boolean().optional(),
  shirtDelivered: z.boolean().optional(),
  moduleDelivered: z.boolean().optional(),
}).strict().refine(data => Object.keys(data).some(key => key !== "id"), {
  message: "Pilih minimal satu data yang akan diubah.",
});

const statusMap: Record<string, StudentStatus> = {
  Calon: StudentStatus.CANDIDATE,
  Aktif: StudentStatus.ACTIVE,
  "Nonaktif sementara": StudentStatus.TEMPORARY_INACTIVE,
  Lulus: StudentStatus.GRADUATED,
};

const statusLabels: Record<string, string> = {
  status: "status",
  name: "nama",
  parent: "orang tua/wali",
  phone: "nomor telepon",
  level: "jenjang",
  grade: "kelas",
  intensiveEnrolled: "program intensif",
  shirtDelivered: "status penyerahan kaos",
  moduleDelivered: "status penyerahan modul",
};

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

export const studentController = {
  async create(input: unknown) {
    const parsed = createStudentSchema.safeParse(input);
    if (!parsed.success) throw badRequest("Data murid tidak valid. Periksa nama, nomor WhatsApp, jenjang, dan kelas.");
    const data = parsed.data;
    if ((data.level === "SD" && (data.grade < 4 || data.grade > 6)) ||
        (data.level === "SMP" && (data.grade < 7 || data.grade > 9))) {
      throw badRequest("Jenjang SD hanya menerima kelas 4–6 dan SMP kelas 7–9.");
    }
    if (data.program === "Intensif Ujian" && !((data.level === "SD" && data.grade === 6) || (data.level === "SMP" && data.grade === 9))) {
      throw badRequest("Program intensif hanya tersedia untuk kelas 6 SD atau kelas 9 SMP.");
    }

    return prisma.$transaction(async tx => {
      const currentIds = await tx.student.findMany({ select: { id: true } });
      const maxNumber = currentIds.reduce((max, student) => {
        const match = /^m-(\d+)$/i.exec(student.id);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 1000);
      const id = `m-${maxNumber + 1}`;
      const familyId = data.familyId || `kel-${id.slice(2)}`;
      await tx.family.upsert({
        where: { id: familyId },
        update: { phone: data.phone },
        create: { id: familyId, name: data.parent, phone: data.phone },
      });
      return tx.student.create({
        data: {
          id,
          name: data.name,
          parent: data.parent,
          phone: data.phone,
          familyId,
          level: data.level === "SMP" ? SchoolLevel.SMP : SchoolLevel.SD,
          grade: String(data.grade),
          program: `Reguler ${data.level}`,
          status: statusMap[data.status],
          joined: new Date(),
          registrationPaid: false,
          shirtDelivered: data.shirtDelivered,
          moduleDelivered: data.moduleDelivered,
          intensiveEnrolled: data.program === "Intensif Ujian",
        },
        include: { family: true },
      });
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
  },

  async update(input: unknown, actor: { id: string; username: string }) {
    const parsed = updateStudentSchema.safeParse(input);
    if (!parsed.success) throw badRequest("Data perubahan murid tidak valid. Periksa kembali isian yang diubah.");
    const data = parsed.data;

    return prisma.$transaction(async tx => {
      const current = await tx.student.findUnique({
        where: { id: data.id },
        select: {
          id: true,
          familyId: true,
          level: true,
          grade: true,
          intensiveEnrolled: true,
        },
      });
      if (!current) throw Object.assign(new Error("Data murid tidak ditemukan."), { status: 404 });

      const level = data.level ?? current.level;
      const grade = data.grade ?? Number(current.grade);
      const intensiveEnrolled = data.intensiveEnrolled ?? current.intensiveEnrolled;
      if ((level === SchoolLevel.SD && (grade < 4 || grade > 6)) ||
          (level === SchoolLevel.SMP && (grade < 7 || grade > 9))) {
        throw badRequest("Kelas tidak sesuai jenjang. SD hanya kelas 4–6 dan SMP kelas 7–9.");
      }
      if (intensiveEnrolled && !((level === SchoolLevel.SD && grade === 6) || (level === SchoolLevel.SMP && grade === 9))) {
        throw badRequest("Program intensif hanya tersedia untuk kelas 6 SD atau kelas 9 SMP.");
      }

      if (data.parent !== undefined || data.phone !== undefined) {
        await tx.family.update({
          where: { id: current.familyId },
          data: {
            ...(data.parent !== undefined ? { name: data.parent } : {}),
            ...(data.phone !== undefined ? { phone: data.phone } : {}),
          },
        });
      }

      const updateData: Prisma.StudentUpdateInput = {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.parent !== undefined ? { parent: data.parent } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.level !== undefined ? { level } : {}),
        ...(data.grade !== undefined ? { grade: String(data.grade) } : {}),
        ...(data.level !== undefined ? { program: `Reguler ${level}` } : {}),
        ...(data.status !== undefined ? { status: statusMap[data.status] } : {}),
        ...(data.intensiveEnrolled !== undefined ? { intensiveEnrolled: data.intensiveEnrolled } : {}),
        ...(data.shirtDelivered !== undefined ? { shirtDelivered: data.shirtDelivered } : {}),
        ...(data.moduleDelivered !== undefined ? { moduleDelivered: data.moduleDelivered } : {}),
      };
      const student = await tx.student.update({
        where: { id: current.id },
        data: updateData,
        include: { family: true, user: { select: { username: true } } },
      });
      const changedFields = Object.keys(data)
        .filter(key => key !== "id")
        .map(key => statusLabels[key] ?? key);
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.username,
          action: "Data murid diperbarui",
          details: `${student.id} · ${changedFields.join(", ")}`,
        },
      });
      return student;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
  },
};
