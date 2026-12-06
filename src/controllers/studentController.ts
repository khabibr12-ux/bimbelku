import { SchoolLevel, StudentStatus } from "@prisma/client";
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

const statusMap: Record<string, StudentStatus> = {
  Calon: StudentStatus.CANDIDATE,
  Aktif: StudentStatus.ACTIVE,
  "Nonaktif sementara": StudentStatus.TEMPORARY_INACTIVE,
  Lulus: StudentStatus.GRADUATED,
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
};
