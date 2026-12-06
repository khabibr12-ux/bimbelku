import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { parentAccountService } from "@/services/parentAccountService";

const schema = z.object({
  familyId: z.string().trim().min(1).max(100),
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,32}$/),
  password: z.string().min(12).max(128),
  status: z.enum(["ACTIVE", "PENDING", "SUSPENDED"]),
}).strict();

export const parentAccountController = {
  list(user: SessionUser) {
    return parentAccountService.list(user);
  },

  save(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data akun orang tua tidak valid."), { status: 400 });
    return parentAccountService.save(user, parsed.data);
  },
};
