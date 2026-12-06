import { SchoolLevel } from "@prisma/client";
import { z } from "zod";
import { registrationService } from "@/services/registrationService";

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  parent: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(24).refine(value => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }),
  level: z.enum(["SD", "SMP"]),
  grade: z.coerce.number().int(),
  username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,32}$/),
  password: z.string().min(12).max(128),
}).strict();

export const registrationController = {
  async register(input: unknown) {
    const parsed = registrationSchema.safeParse(input);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      const messages: Record<string, string> = {
        name: "Nama murid harus berisi 2–100 karakter.",
        parent: "Nama orang tua/wali harus berisi 2–100 karakter.",
        phone: "Nomor WhatsApp harus berisi 8–15 digit.",
        level: "Pilih jenjang SD atau SMP.",
        grade: "Pilih kelas sesuai jenjang yang dipilih.",
        username: "Username harus berisi 3–32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.",
        password: "Kata sandi harus berisi 12–128 karakter.",
      };
      const message = typeof field === "string"
        ? messages[field] || "Periksa kembali data pendaftaran."
        : "Periksa kembali data pendaftaran.";
      throw Object.assign(new Error(message), { status: 400 });
    }
    if ((parsed.data.level === "SD" && (parsed.data.grade < 4 || parsed.data.grade > 6)) ||
        (parsed.data.level === "SMP" && (parsed.data.grade < 7 || parsed.data.grade > 9))) {
      throw Object.assign(new Error("Jenjang SD hanya menerima kelas 4–6 dan SMP kelas 7–9."), { status: 400 });
    }
    return registrationService.register({
      ...parsed.data,
      level: parsed.data.level === "SMP" ? SchoolLevel.SMP : SchoolLevel.SD,
    });
  },
};
