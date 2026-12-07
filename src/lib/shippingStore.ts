import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { VERSION } from "@/lib/shippingModel";
import { advanceShippingRun, getShippingView, initialShippingProgress, randomShippingCode, savedStudentName, ShippingRuleError } from "@/lib/shippingProgress";
import type { ShippingCommand, ShippingResponse } from "@/lib/shippingProtocol";

type Student = { id: string; name: string | null };
type Section = { name: string; term: string; paused: boolean };

async function studentSection(db: Prisma.TransactionClient, courseId: string, studentId: string) {
  // Hold shared locks through the transaction so removing enrollment or pausing
  // the lab cannot race a commit or reveal.
  const [section] = await db.$queryRaw<Section[]>`
    SELECT c."name", c."term", lab."paused"
    FROM "ShippingLab" lab
    JOIN "Course" c ON c."id" = lab."courseId"
    JOIN "Enrollment" e ON e."courseId" = c."id" AND e."userId" = ${studentId}
    WHERE c."id" = ${courseId}
    FOR SHARE OF lab, e`;
  return section ?? null;
}

export function getStudentShippingLab(courseId: string, studentId: string) {
  return prisma.$transaction(async (db) => {
    const section = await studentSection(db, courseId, studentId);
    if (!section) return null;
    const run = await db.shippingLabRun.findUnique({ where: { courseId_userId: { courseId, userId: studentId } } });
    return { section, view: getShippingView(run, section.paused) };
  });
}

export async function updateStudentShippingLab(courseId: string, student: Student, command: ShippingCommand): Promise<ShippingResponse> {
  return prisma.$transaction(async (db) => {
    const section = await studentSection(db, courseId, student.id);
    if (!section) return { ok: false, accessDenied: true, error: "This Shipping Lab is available only to students enrolled in this section." };
    const key = { courseId, userId: student.id };
    const where = { courseId_userId: key };
    let run = await db.shippingLabRun.findUnique({ where });
    const view = () => getShippingView(run, section.paused);
    const refused = (error: string) => ({ ok: false, error, view: view() });
    try {
      if (command.kind === "start" && !run) {
        if (section.paused) return refused("This section’s lab is paused.");
        const displayName = savedStudentName(student.name, command.name);
        // Losing a concurrent insert resumes the winning row. An unlikely code
        // collision with another student leaves no row and retries with a new code.
        for (let tries = 0; !run && tries < 3; tries++) {
          await db.shippingLabRun.createMany({ data: [{ ...key, displayName,
            sessionCode: "S-" + randomShippingCode(), scenarioCode: randomShippingCode(),
            modelVersion: VERSION, state: initialShippingProgress() }], skipDuplicates: true });
          run = await db.shippingLabRun.findUnique({ where });
        }
        if (!run) return refused("A run could not be started. Try again.");
      }
      if (command.kind === "start" || command.kind === "refresh") return { ok: true, view: view() };
      if (!run) return refused("Start the first run before making a decision.");

      const revision = run.revision;
      const next = advanceShippingRun(run, command, section.paused, new Date());
      if (next) {
        const { count } = await db.shippingLabRun.updateMany({ where: { ...key, revision }, data: {
          state: next.progress, completedAt: next.completedAt, revision: { increment: 1 },
        } });
        run = await db.shippingLabRun.findUnique({ where });
        if (!count) {
          // A duplicate operation that already took effect is a successful retry.
          if (run && advanceShippingRun(run, command, section.paused, new Date()) === null) return { ok: true, view: view() };
          return refused("Your saved progress changed. Review the current round and try again.");
        }
      }
      return { ok: true, view: view() };
    } catch (error) {
      if (error instanceof ShippingRuleError) {
        if (run && run.modelVersion !== VERSION) return { ok: false, error: error.message };
        return refused(error.message);
      }
      throw error;
    }
  });
}

export function setShippingLabPaused(courseId: string, instructorId: string, paused: boolean) {
  return prisma.$transaction(async (db) => {
    const [course] = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Course" WHERE "id" = ${courseId} AND "instructorId" = ${instructorId} FOR UPDATE`;
    if (!course) return false;
    if (paused) {
      await db.shippingLab.updateMany({ where: { courseId }, data: { paused: true } });
    } else {
      await db.shippingLab.upsert({ where: { courseId }, create: { courseId }, update: { paused: false } });
    }
    return true;
  });
}
