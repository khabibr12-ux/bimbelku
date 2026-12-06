import { PaymentMethod, Role } from "@prisma/client";
import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { paymentService } from "@/services/paymentService";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const proofFileSchema = z.instanceof(File)
  .refine(file => file.size > 0, "Bukti transfer tidak boleh kosong.")
  .refine(file => file.size <= 3 * 1024 * 1024, "Ukuran bukti transfer maksimal 3 MB.")
  .refine(
    file => ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type),
    "Bukti transfer harus berupa JPG, PNG, WebP, atau PDF.",
  )
  .refine(file => file.name.length <= 255, "Nama file bukti maksimal 255 karakter.");

const invoiceIdsSchema = z.array(z.string().trim().min(1).max(100)).min(1).max(50);

const studentPaymentSchema = z.object({
  invoiceIds: invoiceIdsSchema,
  amount: z.coerce.number().int().positive().safe(),
  proofFile: proofFileSchema,
  note: z.string().trim().max(500).optional().default(""),
}).strict();

const adminPaymentSchema = z.object({
  invoiceIds: invoiceIdsSchema,
  amount: z.coerce.number().int().positive().safe(),
  method: z.enum(["CASH", "TRANSFER"]),
  date: dateSchema.optional(),
  proofFile: proofFileSchema.optional(),
  note: z.string().trim().max(500).optional().default(""),
}).strict().superRefine((payment, context) => {
  if (payment.method === "TRANSFER" && !payment.proofFile) {
    context.addIssue({ code: "custom", path: ["proofFile"], message: "Bukti transfer wajib dilampirkan." });
  }
});

const verificationSchema = z.object({
  paymentId: z.string().trim().min(1).max(100),
  approved: z.boolean(),
  reason: z.string().trim().max(500).optional().default(""),
}).strict();

function invalid(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

export const paymentController = {
  async create(user: SessionUser, input: unknown) {
    if (user.role === Role.STUDENT) {
      const studentInput = input instanceof FormData
        ? {
            invoiceIds: input.getAll("invoiceIds").length
              ? input.getAll("invoiceIds")
              : [input.get("invoiceId")],
            amount: input.get("amount"),
            proofFile: input.get("proof"),
            note: input.get("note") ?? undefined,
          }
        : input;
      const parsed = studentPaymentSchema.safeParse(studentInput);
      if (!parsed.success) {
        throw invalid(parsed.error.issues[0]?.message || "Tagihan, nominal, bukti, atau catatan pembayaran tidak valid.");
      }
      return paymentService.create(user, {
        invoiceIds: parsed.data.invoiceIds,
        amount: parsed.data.amount,
        method: PaymentMethod.TRANSFER,
        date: new Date(),
        proofFile: parsed.data.proofFile,
        note: parsed.data.note,
      });
    }

    if (user.role !== Role.ADMIN) {
      throw Object.assign(new Error("Akses pencatatan pembayaran ditolak."), { status: 403 });
    }
    const adminInput = input instanceof FormData
      ? {
          invoiceIds: input.getAll("invoiceIds"),
          amount: input.get("amount"),
          method: input.get("method"),
          date: input.get("date") || undefined,
          proofFile: input.get("proof") || undefined,
          note: input.get("note") ?? undefined,
        }
      : input;
    const parsed = adminPaymentSchema.safeParse(adminInput);
    if (!parsed.success) {
      throw invalid(parsed.error.issues[0]?.message || "Data pembayaran admin tidak valid.");
    }
    const date = parsed.data.date ? new Date(`${parsed.data.date}T00:00:00.000Z`) : new Date();
    if (Number.isNaN(date.getTime())) throw invalid("Tanggal pembayaran tidak valid.");
    return paymentService.create(user, {
      invoiceIds: parsed.data.invoiceIds,
      amount: parsed.data.amount,
      method: parsed.data.method === "TRANSFER" ? PaymentMethod.TRANSFER : PaymentMethod.CASH,
      date,
      proofFile: parsed.data.proofFile,
      note: parsed.data.note,
    });
  },

  async verify(user: SessionUser, input: unknown) {
    const parsed = verificationSchema.safeParse(input);
    if (!parsed.success) throw invalid("Data verifikasi pembayaran tidak valid.");
    if (!parsed.data.approved && !parsed.data.reason) {
      throw invalid("Alasan penolakan wajib diisi.");
    }
    return paymentService.verify(user, parsed.data.paymentId, parsed.data.approved, parsed.data.reason);
  },
};
