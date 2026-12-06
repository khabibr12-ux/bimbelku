import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { adminAccountService } from "@/services/adminAccountService";

const schema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,32}$/),
  password: z.string().min(12).max(128).optional(),
  status: z.enum(["ACTIVE", "PENDING", "SUSPENDED"]).optional(),
}).strict();

export const adminAccountController = {
  list(user: SessionUser) {
    return adminAccountService.list(user);
  },

  save(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data akun Admin tidak valid."), { status: 400 });
    return adminAccountService.save(user, parsed.data);
  },

  remove(user: SessionUser, input: unknown) {
    const parsed = z.object({ id: z.string().trim().min(1).max(100) }).strict().safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("ID akun Admin tidak valid."), { status: 400 });
    return adminAccountService.remove(user, parsed.data.id);
  },
};
