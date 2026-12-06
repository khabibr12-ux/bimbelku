import { SchoolLevel } from "@prisma/client";
import { z } from "zod";
import { tutorService } from "@/services/tutorService";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  level: z.enum(["SD", "SMP"]),
  phone: z.string().trim().max(24).refine(value => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }),
  competency: z.string().trim().min(2).max(200),
  isSubstitute: z.boolean().optional().default(false),
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,32}$/),
  password: z.string().min(12).max(128),
}).strict();

const accountSchema = z.object({
  tutorId: z.string().trim().min(1).max(100),
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,32}$/),
  password: z.string().min(12).max(128),
  status: z.enum(["ACTIVE", "PENDING", "SUSPENDED"]),
}).strict();

export const tutorController = {
  async create(input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data tentor tidak valid."), { status: 400 });
    const data = parsed.data;
    return tutorService.create({
      ...data,
      level: data.level === "SMP" ? SchoolLevel.SMP : SchoolLevel.SD,
    });
  },

  async manageAccount(input: unknown) {
    const parsed = accountSchema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data akun tentor tidak valid."), { status: 400 });
    return tutorService.manageAccount({
      ...parsed.data,
    });
  },
};
