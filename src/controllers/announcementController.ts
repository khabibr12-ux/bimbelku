import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { announcementService } from "@/services/announcementService";

const schema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(3000),
  published: z.boolean().default(true),
  expiresOn: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional().default(""),
}).strict();

export const announcementController = {
  list(user: SessionUser) {
    return announcementService.list(user);
  },

  save(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data pengumuman tidak valid."), { status: 400 });
    const data = parsed.data;
    const expiresAt = data.expiresOn ? new Date(`${data.expiresOn}T23:59:59.999Z`) : null;
    if (expiresAt && (
      Number.isNaN(expiresAt.getTime()) || expiresAt.toISOString().slice(0, 10) !== data.expiresOn
    )) {
      throw Object.assign(new Error("Tanggal akhir pengumuman tidak valid."), { status: 400 });
    }
    return announcementService.save(user, {
      id: data.id,
      title: data.title,
      body: data.body,
      published: data.published,
      expiresAt,
    });
  },
};
