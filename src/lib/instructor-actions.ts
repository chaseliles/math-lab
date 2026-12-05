"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireInstructor } from "@/lib/session";
import { safeImageExt } from "@/lib/image-ext";
import {
  assertCanManageProblem,
  instructorProblemWhere,
  requireInstructorCourseId,
} from "@/lib/course-bank";
import { parseContest } from "@/lib/contests";
import { prisma } from "@/lib/db";
import { joinCode } from "@/lib/utils";
import { logAudit } from "@/lib/usage";
import type { AnswerType, ContestType, ContentStatus } from "@prisma/client";
import fs from "fs";
import path from "path";
import { randomBytes } from "crypto";
import {
  markAnswerCorrectWithScope,
  type MarkCorrectScope,
} from "@/lib/instructor-grade";

export async function createCourse(formData: FormData) {
  const user = await requireInstructor();
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  if (!title) return;

  const { defaultCourseSettings, serializeCourseSettings, enabledContests } =
    await import("@/lib/course-settings");
  const settings = defaultCourseSettings();

  const course = await prisma.course.create({
    data: {
      title,
      description,
      joinCode: joinCode(),
      ownerId: user.id,
      contestTags: JSON.stringify(enabledContests(settings)),
      settingsJson: serializeCourseSettings(settings),
      instructors: {
        create: { userId: user.id, role: "OWNER" },
      },
    },
  });
  await logAudit(user.id, "create_course", course.id);
  revalidatePath("/instructor/courses");
}

export async function updateCourseSettings(formData: FormData) {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return { error: "Missing course id" };

  const { canManageCourse } = await import("@/lib/course-access");
  const course = await prisma.course.findUnique({ where: { id } });
  if (!course) return { error: "Course not found" };
  if (!(await canManageCourse(user, id))) {
    return { error: "Forbidden" };
  }

  const title = String(formData.get("title") || course.title).trim();
  const description = String(
    formData.get("description") ?? course.description
  ).trim();
  const rawSettings = String(formData.get("settingsJson") || "");

  const { parseCourseSettings, serializeCourseSettings, enabledContests } =
    await import("@/lib/course-settings");
  const settings = parseCourseSettings(rawSettings || course.settingsJson);

  await prisma.course.update({
    where: { id },
    data: {
      title: title || course.title,
      description,
      settingsJson: serializeCourseSettings(settings),
      contestTags: JSON.stringify(enabledContests(settings)),
    },
  });
  await logAudit(user.id, "update_course_settings", id);
  revalidatePath("/instructor/courses");
  revalidatePath("/instructor");
  revalidatePath("/instructor/teams");
  revalidatePath("/instructor/season");
  revalidatePath("/instructor/content");
  revalidatePath("/instructor/assign");
  revalidatePath("/instructor/import");
  return { ok: true };
}

/**
 * Add a co-instructor by username. They must already have INSTRUCTOR or ADMIN role.
 * Any coach with access (or admin) may add coaches.
 */
export async function addCourseInstructor(formData: FormData) {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "").trim();
  const { normalizeUsername } = await import("@/lib/username");
  const username = normalizeUsername(
    String(formData.get("username") || formData.get("email") || "")
  );
  if (!courseId) return { error: "Missing course" };
  if (!username) return { error: "Enter a username" };

  const { canManageCourse } = await import("@/lib/course-access");
  if (!(await canManageCourse(user, courseId))) {
    return { error: "Forbidden" };
  }

  const coach = await prisma.user.findUnique({ where: { username } });
  if (!coach || !coach.active) {
    return {
      error:
        "No active account with that username. Create them under Admin → Users as Instructor first.",
    };
  }
  if (coach.role !== "INSTRUCTOR" && coach.role !== "ADMIN") {
    return {
      error: `${coach.username} is a ${coach.role}. Change their role to Instructor (Admin → Users) before adding them as a coach.`,
    };
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, ownerId: true, title: true },
  });
  if (!course) return { error: "Course not found" };

  if (coach.id === course.ownerId) {
    return { error: "That person is already the primary owner of this course." };
  }

  const existing = await prisma.courseInstructor.findUnique({
    where: {
      courseId_userId: { courseId, userId: coach.id },
    },
  });
  if (existing) {
    return { error: "Already a coach on this course." };
  }

  await prisma.courseInstructor.create({
    data: { courseId, userId: coach.id, role: "COACH" },
  });
  await logAudit(user.id, "add_course_instructor", `${courseId}:${coach.id}`);
  revalidatePath("/instructor/courses");
  revalidatePath("/instructor");
  revalidatePath("/instructor/students");
  return {
    ok: true as const,
    coach: {
      id: coach.id,
      name: coach.name,
      username: coach.username,
      role: "COACH",
    },
  };
}

/**
 * Remove a co-instructor. Cannot remove the primary owner.
 * Coaches may remove other coaches; only owner/admin may remove anyone except owner.
 */
export async function removeCourseInstructor(formData: FormData) {
  const user = await requireInstructor();
  const courseId = String(formData.get("courseId") || "").trim();
  const userId = String(formData.get("userId") || "").trim();
  if (!courseId || !userId) return { error: "Missing ids" };

  const { canManageCourse } = await import("@/lib/course-access");
  if (!(await canManageCourse(user, courseId))) {
    return { error: "Forbidden" };
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { ownerId: true },
  });
  if (!course) return { error: "Course not found" };
  if (userId === course.ownerId) {
    return {
      error:
        "Cannot remove the primary owner. Create a new course or ask an admin to transfer ownership.",
    };
  }

  await prisma.courseInstructor.deleteMany({
    where: { courseId, userId },
  });
  await logAudit(user.id, "remove_course_instructor", `${courseId}:${userId}`);
  revalidatePath("/instructor/courses");
  revalidatePath("/instructor");
  revalidatePath("/instructor/students");
  return { ok: true as const };
}

export async function createProblem(formData: FormData) {
  const user = await requireInstructor();
  const contest =
    parseContest(String(formData.get("contest") || "MATHEMATICS")) ||
    "MATHEMATICS";
  const courseId = await requireInstructorCourseId(
    user,
    String(formData.get("courseId") || "")
  );
  const topic = String(formData.get("topic") || "");
  const promptMd =
    String(formData.get("promptMd") || "").trim() || "New problem — edit me.";
  const answerType = String(
    formData.get("answerType") || "MULTIPLE_CHOICE"
  ) as AnswerType;
  const canonicalAnswer = String(formData.get("canonicalAnswer") || "");
  const solutionMd = String(formData.get("solutionMd") || "");
  const choicesRaw = String(formData.get("choices") || "");
  const difficulty = Number(formData.get("difficulty") || 3);
  const goToEditor = formData.get("goToEditor") === "1";

  let interactionJson = "{}";
  if (answerType === "MULTIPLE_CHOICE" && choicesRaw.trim()) {
    const lines = choicesRaw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const choices = lines.map((label, i) => ({
      id: String.fromCharCode(65 + i),
      label: label.replace(/^[A-E][).:]\s*/i, ""),
    }));
    interactionJson = JSON.stringify({ choices });
  }

  const problem = await prisma.problemBankItem.create({
    data: {
      courseId,
      contest,
      topic,
      promptMd,
      answerType,
      canonicalAnswer,
      solutionMd,
      interactionJson,
      difficulty,
      status: goToEditor ? "DRAFT" : "PUBLISHED",
      authorId: user.id,
      sourceMeet: "Instructor",
    },
  });
  await logAudit(user.id, "create_problem", topic || problem.id);
  revalidatePath("/instructor/content");
  if (goToEditor) {
    redirect(`/instructor/content/problems/${problem.id}`);
  }
}

export async function updateProblem(formData: FormData) {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return { error: "Missing id" };
  await assertCanManageProblem(user, id);

  const contest =
    parseContest(String(formData.get("contest") || "MATHEMATICS")) ||
    "MATHEMATICS";
  const topic = String(formData.get("topic") || "");
  const subtopic = String(formData.get("subtopic") || "");
  const promptMd = String(formData.get("promptMd") || "").trim();
  const answerType = String(
    formData.get("answerType") || "MULTIPLE_CHOICE"
  ) as AnswerType;
  const canonicalAnswer = String(formData.get("canonicalAnswer") || "");
  const solutionMd = String(formData.get("solutionMd") || "");
  const wikiMd = String(formData.get("wikiMd") || "");
  const rubricHints = String(formData.get("rubricHints") || "");
  const choicesRaw = String(formData.get("choices") || "");
  const difficulty = Number(formData.get("difficulty") || 3);
  const tolerance = Number(formData.get("tolerance") || 0.01);
  const status = String(formData.get("status") || "PUBLISHED") as ContentStatus;
  const sourceMeet = String(formData.get("sourceMeet") || "");
  const sourceYearRaw = String(formData.get("sourceYear") || "");
  const sourceYear = sourceYearRaw ? Number(sourceYearRaw) : null;
  const sourceProblemNumbers = String(
    formData.get("sourceProblemNumbers") || ""
  );
  const stemGroupId = String(formData.get("stemGroupId") || "");
  const tagsRaw = String(formData.get("tags") || "");
  const imageRelsRaw = String(formData.get("imageRelsJson") || "[]");

  if (!promptMd) return { error: "Prompt is required" };

  let interactionJson = "{}";
  if (answerType === "MULTIPLE_CHOICE") {
    const lines = choicesRaw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const choices = lines.map((label, i) => ({
      id: String.fromCharCode(65 + i),
      label: label.replace(/^[A-E][).:]\s*/i, ""),
    }));
    interactionJson = JSON.stringify({ choices });
  }

  const tags = tagsRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  let imageRelsJson = "[]";
  try {
    const parsed = JSON.parse(imageRelsRaw);
    imageRelsJson = JSON.stringify(Array.isArray(parsed) ? parsed : []);
  } catch {
    imageRelsJson = "[]";
  }

  // Optional new image uploads (stored in private uploads directory)
  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length) {
    const existing = JSON.parse(imageRelsJson) as string[];
    const dir = path.join(process.cwd(), "uploads", "problems", id);
    fs.mkdirSync(dir, { recursive: true });
    for (const file of files) {
      const ext = safeImageExt(file.name);
      if (!ext) continue; // skip non-image files
      const name = `${Date.now()}-${randomBytes(3).toString("hex")}${ext}`;
      const abs = path.join(dir, name);
      const buf = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(abs, buf);
      // Store path for authenticated serving
      existing.push(`/api/secure-image?path=problems/${id}/${name}`);
    }
    imageRelsJson = JSON.stringify(existing);
  }

  await prisma.problemBankItem.update({
    where: { id },
    data: {
      contest,
      topic,
      subtopic,
      promptMd,
      answerType,
      canonicalAnswer,
      solutionMd,
      wikiMd,
      rubricHints,
      interactionJson,
      difficulty: Math.min(5, Math.max(1, difficulty || 3)),
      tolerance: Number.isFinite(tolerance) ? tolerance : 0.01,
      status: ["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"].includes(status)
        ? status
        : "PUBLISHED",
      sourceMeet,
      sourceYear: sourceYear && Number.isFinite(sourceYear) ? sourceYear : null,
      sourceProblemNumbers,
      stemGroupId,
      tagsJson: JSON.stringify(tags),
      imageRelsJson,
    },
  });

  const { syncImportJobStatusesFromProblems } = await import(
    "@/lib/import-job-status"
  );
  await syncImportJobStatusesFromProblems();

  await logAudit(user.id, "update_problem", id);
  revalidatePath("/instructor/content");
  revalidatePath(`/instructor/content/problems/${id}`);
  return { ok: true };
}

/** Snapshot for refreshing an import-review card after editing. */
export async function getProblemReviewSnapshot(problemId: string) {
  const user = await requireInstructor();
  const id = String(problemId || "").trim();
  if (!id) return null;
  await assertCanManageProblem(user, id);
  const p = await prisma.problemBankItem.findUnique({
    where: { id },
    select: {
      id: true,
      promptMd: true,
      solutionMd: true,
      wikiMd: true,
      topic: true,
      answerType: true,
      canonicalAnswer: true,
      sourceProblemNumbers: true,
      stemGroupId: true,
      imageRelsJson: true,
      difficulty: true,
    },
  });
  if (!p) return null;
  const { safeJsonParse } = await import("@/lib/utils");
  return {
    problemId: p.id,
    promptMd: p.promptMd,
    solutionMd: p.solutionMd,
    wikiMd: p.wikiMd,
    topic: p.topic,
    answerType: p.answerType,
    canonicalAnswer: p.canonicalAnswer,
    sourceNumbers: p.sourceProblemNumbers,
    stemGroupId: p.stemGroupId,
    imageUrls: safeJsonParse<string[]>(p.imageRelsJson, []),
    difficulty: p.difficulty,
  };
}

export async function deleteProblem(formData: FormData) {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return;
  const { safeReturnPath } = await import("@/lib/utils");
  const returnTo = safeReturnPath(
    String(formData.get("returnTo") || ""),
    "/instructor/content"
  );
  await assertCanManageProblem(user, id);
  await prisma.problemBankItem.delete({ where: { id } });
  removeProblemUploadDir(id);
  const { syncImportJobStatusesFromProblems } = await import(
    "@/lib/import-job-status"
  );
  await syncImportJobStatusesFromProblems();
  await logAudit(user.id, "delete_problem", id);
  revalidatePath("/instructor/content");
  revalidatePath("/instructor/import");
  // Strip hash — redirect targets path only; import page restores via hash if present in returnTo
  const pathOnly = returnTo.split("#")[0] || "/instructor/content";
  redirect(pathOnly);
}

const ALLOWED_STATUSES: ContentStatus[] = [
  "DRAFT",
  "REVIEW",
  "PUBLISHED",
  "ARCHIVED",
];

/** Bulk-set status (publish, unpublish → draft, review, archive). */
export async function bulkSetProblemStatus(
  ids: string[],
  status: ContentStatus
) {
  const user = await requireInstructor();
  const unique = [...new Set(ids.map(String).filter(Boolean))];
  if (!unique.length) return { updated: 0, error: "No problems selected" };
  if (!ALLOWED_STATUSES.includes(status)) {
    return { updated: 0, error: "Invalid status" };
  }

  const scope = await instructorProblemWhere(user);
  const result = await prisma.problemBankItem.updateMany({
    where: { id: { in: unique }, ...scope },
    data: { status },
  });

  // When every problem from an import is published, clear READY FOR REVIEW
  const { syncImportJobStatusesFromProblems } = await import(
    "@/lib/import-job-status"
  );
  await syncImportJobStatusesFromProblems();

  await logAudit(
    user.id,
    "bulk_set_problem_status",
    `${status}: ${result.count} of ${unique.length}`
  );
  revalidatePath("/instructor/content");
  revalidatePath("/app");
  return { updated: result.count };
}

/** Bulk-delete problems by id. Cascades assignment links & answers via Prisma. */
export async function bulkDeleteProblems(ids: string[]) {
  const user = await requireInstructor();
  const unique = [...new Set(ids.map(String).filter(Boolean))];
  if (!unique.length) return { deleted: 0, error: "No problems selected" };

  const scope = await instructorProblemWhere(user);
  const result = await prisma.problemBankItem.deleteMany({
    where: { id: { in: unique }, ...scope },
  });

  for (const id of unique) {
    removeProblemUploadDir(id);
  }

  await logAudit(
    user.id,
    "bulk_delete_problems",
    `${result.count} of ${unique.length} requested`
  );
  revalidatePath("/instructor/content");
  revalidatePath("/app");
  return { deleted: result.count };
}

/** Delete every problem in this instructor's courses (not other coaches'). */
export async function deleteAllProblems(confirm: string) {
  const user = await requireInstructor();
  if (confirm !== "DELETE ALL") {
    return { deleted: 0, error: 'Type "DELETE ALL" to confirm' };
  }

  const scope = await instructorProblemWhere(user);
  const all = await prisma.problemBankItem.findMany({
    where: scope,
    select: { id: true },
  });
  const ids = all.map((p) => p.id);
  const result = await prisma.problemBankItem.deleteMany({ where: scope });

  for (const id of ids) {
    removeProblemUploadDir(id);
  }

  await logAudit(user.id, "delete_all_problems", String(result.count));
  revalidatePath("/instructor/content");
  revalidatePath("/app");
  return { deleted: result.count };
}

function removeProblemUploadDir(problemId: string) {
  try {
    const dir = path.join(
      process.cwd(),
      "public",
      "uploads",
      "problems",
      problemId
    );
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // best-effort cleanup
  }
}

export async function createShortcut(formData: FormData) {
  const user = await requireInstructor();
  const contest = String(formData.get("contest") || "NUMBER_SENSE") as ContestType;
  const topic = String(formData.get("topic") || "");
  const title = String(formData.get("title") || "");
  const bodyMd = String(formData.get("bodyMd") || "");
  if (!title || !bodyMd) return;
  await prisma.shortcut.create({
    data: { contest, topic, title, bodyMd, authorId: user.id },
  });
  revalidatePath("/instructor/content");
  revalidatePath("/app/library");
}

export async function createVideo(formData: FormData) {
  const user = await requireInstructor();
  const contest = String(formData.get("contest") || "MATHEMATICS") as ContestType;
  const topic = String(formData.get("topic") || "");
  const title = String(formData.get("title") || "");
  const url = String(formData.get("url") || "");
  const description = String(formData.get("description") || "");
  if (!title || !url) return;
  await prisma.videoLink.create({
    data: { contest, topic, title, url, description, authorId: user.id },
  });
  revalidatePath("/instructor/content");
  revalidatePath("/app/library");
}

/** Mark an attempt answer correct; optional retroactive scopes. */
export async function markAnswerCorrect(input: {
  answerId: string;
  scope: MarkCorrectScope;
  studentId: string;
  sessionId: string;
}) {
  const user = await requireInstructor();
  try {
    const result = await markAnswerCorrectWithScope({
      answerId: input.answerId,
      scope: input.scope,
      actorId: user.id,
      actorRole: user.role,
    });
    revalidatePath(`/instructor/students/${input.studentId}`);
    revalidatePath(
      `/instructor/students/${input.studentId}/sessions/${input.sessionId}`
    );
    revalidatePath("/instructor/students");
    revalidatePath("/instructor");
    revalidatePath("/instructor/content");
    return result;
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof Error ? e.message : "Could not update grade",
    };
  }
}
