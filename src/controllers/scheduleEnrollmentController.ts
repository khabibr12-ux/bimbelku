import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { scheduleEnrollmentService } from "@/services/scheduleEnrollmentService";

const schema = z.object({ scheduleId: z.string().trim().min(1).max(100) }).strict();

export const scheduleEnrollmentController = {
  async enroll(user: SessionUser, input: unknown) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Jadwal kelas tidak valid."), { status: 400 });
    return scheduleEnrollmentService.enroll(user, parsed.data.scheduleId);
  },
};
