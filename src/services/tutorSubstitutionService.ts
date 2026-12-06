import { randomUUID } from "node:crypto";
import { Prisma, Role } from "@prisma/client";
import type { SessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

function failure(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isAdmin(user: SessionUser) {
  return user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN;
}

function qualified(competency: string, title: string) {
  const subject = title.toLowerCase();
  return competency.split(",").some(skill => skill.trim() && subject.includes(skill.trim().toLowerCase()));
}

function conflicts(
  tutorId: string,
  schedule: { id: string; day: string; start: string; end: string },
  schedules: Array<{ id: string; tutorId: string; day: string; start: string; end: string }>,
) {
  return schedules.some(item =>
    item.id !== schedule.id && item.tutorId === tutorId && item.day === schedule.day &&
    schedule.start < item.end && schedule.end > item.start,
  );
}

export const tutorSubstitutionService = {
  async list(user: SessionUser) {
    if (!isAdmin(user)) throw failure("Akses permintaan tentor pengganti ditolak.", 403);
    const [substitutions, schedules] = await Promise.all([
      prisma.tutorSubstitution.findMany({
        include: { schedule: true, originalTutor: true, candidate: true },
        orderBy: { requestedAt: "desc" },
      }),
      prisma.schedule.findMany({
        include: { tutor: true },
        orderBy: [{ day: "asc" }, { start: "asc" }],
      }),
    ]);
    return { substitutions, schedules };
  },

  async candidates(user: SessionUser, scheduleId: string) {
    if (!isAdmin(user)) throw failure("Akses pemilihan tentor pengganti ditolak.", 403);
    const schedule = await prisma.schedule.findUnique({ where: { id: scheduleId } });
    if (!schedule) throw failure("Jadwal tidak ditemukan.", 404);
    const [tutors, schedules] = await Promise.all([
      prisma.tutor.findMany({ where: { level: schedule.level }, orderBy: { name: "asc" } }),
      prisma.schedule.findMany({ select: { id: true, tutorId: true, day: true, start: true, end: true } }),
    ]);
    const pending = await prisma.tutorSubstitution.findFirst({
      where: { scheduleId, status: "pending" },
      select: { id: true },
    });
    if (pending) return [];
    return tutors.filter(tutor =>
      tutor.id !== schedule.tutorId &&
      qualified(tutor.competency, schedule.title) &&
      !conflicts(tutor.id, schedule, schedules),
    );
  },

  async request(user: SessionUser, scheduleId: string, candidateTutorId: string) {
    if (!isAdmin(user)) throw failure("Hanya admin yang dapat meminta tentor pengganti.", 403);
    return prisma.$transaction(async tx => {
      const schedule = await tx.schedule.findUnique({ where: { id: scheduleId } });
      const candidate = await tx.tutor.findUnique({ where: { id: candidateTutorId } });
      if (!schedule || !candidate) throw failure("Jadwal atau calon tentor tidak ditemukan.", 404);
      if (candidate.level !== schedule.level || !qualified(candidate.competency, schedule.title)) {
        throw failure("Jenjang dan kompetensi calon tentor harus sesuai dengan jadwal.", 400);
      }
      const pending = await tx.tutorSubstitution.findFirst({ where: { scheduleId, status: "pending" } });
      if (pending) throw failure("Jadwal ini sudah memiliki permintaan tentor pengganti yang menunggu.", 409);
      const schedules = await tx.schedule.findMany({
        where: { day: schedule.day, start: { lt: schedule.end }, end: { gt: schedule.start } },
        select: { id: true, tutorId: true, day: true, start: true, end: true },
      });
      if (conflicts(candidate.id, schedule, schedules)) throw failure("Tentor pengganti memiliki jadwal yang bertabrakan.", 409);
      const substitution = await tx.tutorSubstitution.create({
        data: {
          id: `SUB-${randomUUID()}`,
          scheduleId,
          currentTutorId: schedule.tutorId,
          candidateTutorId,
          status: "pending",
          requestedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Permintaan tentor pengganti",
          details: `${schedule.title} · ${candidate.name}`,
        },
      });
      return substitution;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },

  async decide(user: SessionUser, id: string, decision: "accepted" | "rejected") {
    if (!isAdmin(user)) throw failure("Hanya admin yang dapat memproses permintaan pengganti.", 403);
    return prisma.$transaction(async tx => {
      const substitution = await tx.tutorSubstitution.findUnique({
        where: { id },
        include: {
          schedule: { include: { students: true } },
          candidate: true,
        },
      });
      if (!substitution || substitution.status !== "pending") {
        throw failure("Permintaan pengganti tidak ditemukan atau sudah diproses.", 404);
      }
      const now = new Date();
      if (decision === "rejected") {
        const updated = await tx.tutorSubstitution.update({
          where: { id },
          data: { status: decision, confirmedAt: now },
        });
        await tx.auditLog.create({
          data: {
            id: `LOG-${randomUUID()}`,
            actorId: user.id,
            actorName: user.username,
            action: "Tentor pengganti ditolak",
            details: `${substitution.schedule.title} · ${substitution.candidate.name}`,
          },
        });
        return updated;
      }
      const schedule = substitution.schedule;
      if (schedule.tutorId !== substitution.currentTutorId ||
          substitution.candidate.level !== schedule.level ||
          !qualified(substitution.candidate.competency, schedule.title)) {
        throw failure("Jadwal atau kompetensi tentor berubah sejak permintaan dibuat. Buat permintaan baru.", 409);
      }
      const schedules = await tx.schedule.findMany({
        where: {
          id: { not: schedule.id },
          tutorId: substitution.candidateTutorId,
          day: schedule.day,
          start: { lt: schedule.end },
          end: { gt: schedule.start },
        },
        select: { id: true },
      });
      if (schedules.length) throw failure("Tentor pengganti memiliki jadwal yang bertabrakan.", 409);
      const before = {
        title: schedule.title,
        level: schedule.level,
        grades: schedule.grades,
        program: schedule.program,
        intensiveMonths: schedule.intensiveMonths,
        day: schedule.day,
        start: schedule.start,
        end: schedule.end,
        room: schedule.room,
        tutorId: schedule.tutorId,
        studentIds: schedule.students.map(item => item.studentId),
      } satisfies Prisma.InputJsonObject;
      const updatedSchedule = await tx.schedule.update({
        where: { id: schedule.id },
        data: { tutorId: substitution.candidateTutorId },
      });
      await tx.scheduleHistory.create({
        data: {
          scheduleId: schedule.id,
          actor: user.username,
          before,
          after: { ...before, tutorId: updatedSchedule.tutorId },
        },
      });
      const updated = await tx.tutorSubstitution.update({
        where: { id },
        data: { status: decision, confirmedAt: now },
      });
      await tx.auditLog.create({
        data: {
          id: `LOG-${randomUUID()}`,
          actorId: user.id,
          actorName: user.username,
          action: "Tentor pengganti diterima",
          details: `${schedule.title} · ${substitution.candidate.name}`,
        },
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },
};
