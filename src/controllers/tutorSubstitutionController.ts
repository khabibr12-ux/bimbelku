import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { tutorSubstitutionService } from "@/services/tutorSubstitutionService";

const requestSchema = z.object({
  scheduleId: z.string().trim().min(1).max(100),
  candidateTutorId: z.string().trim().min(1).max(100),
}).strict();

const decisionSchema = z.object({
  id: z.string().trim().min(1).max(100),
  decision: z.enum(["accepted", "rejected"]),
}).strict();

export const tutorSubstitutionController = {
  list(user: SessionUser) {
    return tutorSubstitutionService.list(user);
  },

  candidates(user: SessionUser, scheduleId: string) {
    return tutorSubstitutionService.candidates(user, scheduleId);
  },

  request(user: SessionUser, input: unknown) {
    const parsed = requestSchema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Data permintaan tentor pengganti tidak valid."), { status: 400 });
    return tutorSubstitutionService.request(user, parsed.data.scheduleId, parsed.data.candidateTutorId);
  },

  decide(user: SessionUser, input: unknown) {
    const parsed = decisionSchema.safeParse(input);
    if (!parsed.success) throw Object.assign(new Error("Keputusan permintaan tentor pengganti tidak valid."), { status: 400 });
    return tutorSubstitutionService.decide(user, parsed.data.id, parsed.data.decision);
  },
};
