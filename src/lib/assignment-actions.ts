"use server";

import { revalidatePath } from "next/cache";
import type { PracticeMode } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { assertCanManageCourse } from "@/lib/course-access";
import { logAudit } from "@/lib/usage";
import { assembleMockTest } from "@/lib/mock-assembly";
import { DEFAULT_RULES, parseRulesJson } from "@/lib/scoring";
import { parseContest } from "@/lib/contests";

export async function createPublishedAssignment(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "");
  const title = String(formData.get("title") || "").trim();
  const contest = parseContest(String(formData.get("contest") || ""));
  const kind = String(formData.get("kind") || "DRILL").toUpperCase();
  if (!courseId || !title || !contest) return;
  await assertCanManageCourse(user, courseId);

  const dueRaw = String(formData.get("dueAt") || "");
  const dueAt = dueRaw ? new Date(dueRaw) : null;
  const sourceYearRaw = String(formData.get("sourceYear") || "");
  const sourceYear = sourceYearRaw ? Number(sourceYearRaw) : null;
  const sourceMeet = String(formData.get("sourceMeet") || "").trim();
  const topicFilter = String(formData.get("topicFilter") || "").trim();
  const allowPartial = String(formData.get("allowPartial") || "") === "1";
  const problemCountRaw = Number(formData.get("problemCount") || 0);

  const pack = await prisma.scoringPack.findFirst({
    where: { contest, isDefault: true },
  });
  const rules = pack
    ? parseRulesJson(pack.rulesJson, contest)
    : DEFAULT_RULES[contest];

  const isMock = kind === "MOCK";
  const mode: PracticeMode = isMock ? "CONTEST" : "DRILL";
  const targetCount = isMock
    ? rules.problemCount
    : Math.min(40, Math.max(5, problemCountRaw || 10));

  const bankWhere = {
    courseId,
    contest,
    status: "PUBLISHED" as const,
    ...(sourceYear ? { sourceYear } : {}),
    ...(sourceMeet ? { sourceMeet } : {}),
    ...(topicFilter && !isMock ? { topic: topicFilter } : {}),
  };

  const bank = await prisma.problemBankItem.findMany({
    where: bankWhere,
    select: {
      id: true,
      contest: true,
      topic: true,
      difficulty: true,
      answerType: true,
      stemGroupId: true,
      tagsJson: true,
    },
  });

  let problemIds: string[] = [];
  let storedCount = targetCount;
  let randomFromBank = !isMock;

  if (isMock) {
    const assembled = assembleMockTest({
      contest,
      bank,
      targetCount,
      timeLimitSec: rules.timeLimitSec,
    });
    if (assembled.meta.partial && !allowPartial) {
      throw new Error(
        assembled.meta.bankHint ||
          `Full mock needs ${targetCount} published items; bank has ${assembled.problems.length}. Allow a short scrimmage or publish more in Content Studio.`
      );
    }
    problemIds = assembled.problems.map((p) => p.id);
    storedCount = problemIds.length;
    randomFromBank = false;
  }

  const assignment = await prisma.assignment.create({
    data: {
      courseId,
      title,
      description: String(formData.get("description") || "").trim(),
      contest,
      mode,
      kind: isMock ? "MOCK" : "DRILL",
      topicFilter,
      timeLimitSec: isMock ? rules.timeLimitSec : null,
      problemCount: storedCount,
      scoringPackId: pack?.id,
      publishState: "PUBLISHED",
      randomFromBank,
      dueAt: dueAt && !Number.isNaN(dueAt.getTime()) ? dueAt : null,
      sourceYear: sourceYear && Number.isFinite(sourceYear) ? sourceYear : null,
      sourceMeet,
      allowPartial,
      createdById: user.id,
      problems: problemIds.length
        ? {
            create: problemIds.map((problemId, position) => ({
              problemId,
              position,
            })),
          }
        : undefined,
    },
  });

  await logAudit(user.id, "create_assignment", assignment.id, {
    courseId,
    kind: assignment.kind,
  });
  revalidatePath("/instructor/assign");
  revalidatePath("/app/classwork");
}

export async function unpublishAssignment(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  const row = await prisma.assignment.findUnique({ where: { id } });
  if (!row?.courseId) return;
  await assertCanManageCourse(user, row.courseId);
  await prisma.assignment.update({
    where: { id },
    data: { publishState: "DRAFT" },
  });
  revalidatePath("/instructor/assign");
  revalidatePath("/app/classwork");
}

export async function publishAssignment(formData: FormData) {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  const row = await prisma.assignment.findUnique({ where: { id } });
  if (!row?.courseId) return { error: "Not found" };
  await assertCanManageCourse(user, row.courseId);
  await prisma.assignment.update({
    where: { id },
    data: { publishState: "PUBLISHED" },
  });
  revalidatePath("/instructor/assign");
  revalidatePath("/app/classwork");
  return { ok: true };
}
