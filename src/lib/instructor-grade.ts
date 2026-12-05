import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  evalSimpleNumericExpr,
  gradeAnswer,
  splitAnswerAlternatives,
} from "@/lib/grade";
import { rescoreSession } from "@/lib/sessions";
import { levelFromXp } from "@/lib/student-performance";
import { logAudit } from "@/lib/usage";

export type MarkCorrectScope =
  | "this"
  | "same_answer"
  | "regrade_problem";

export type MarkCorrectResult = {
  ok: true;
  answersChanged: number;
  sessionsRescored: number;
  problemUpdated: boolean;
  newCanonical?: string;
  message: string;
};

/** Loose normalize for "same answer" matching across students. */
export function normalizeRawAnswer(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/\$/g, "");
}

/** True if two student answers should count as the same key. */
export function rawAnswersMatch(a: string, b: string): boolean {
  const na = normalizeRawAnswer(a);
  const nb = normalizeRawAnswer(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const xa = evalSimpleNumericExpr(a);
  const xb = evalSimpleNumericExpr(b);
  if (xa != null && xb != null && Math.abs(xa - xb) < 1e-9) return true;
  return false;
}

/** Append an alternate form to canonical without duplicating. */
export function appendCanonicalAlternate(
  canonical: string,
  studentAnswer: string
): { next: string; changed: boolean } {
  const alt = String(studentAnswer || "").trim();
  if (!alt) return { next: canonical, changed: false };
  const existing = splitAnswerAlternatives(canonical || "");
  for (const e of existing) {
    if (rawAnswersMatch(e, alt)) {
      return { next: canonical || alt, changed: false };
    }
    // also accept if student already grades equal under local rules
    if (normalizeRawAnswer(e) === normalizeRawAnswer(alt)) {
      return { next: canonical || alt, changed: false };
    }
  }
  if (!canonical?.trim()) return { next: alt, changed: true };
  return { next: `${canonical.trim()}, ${alt}`, changed: true };
}

export async function assertCanViewStudent(
  instructorId: string,
  role: Role,
  studentId: string
) {
  const { assertCanViewStudentStaff } = await import("@/lib/course-access");
  await assertCanViewStudentStaff(instructorId, role, studentId);
}

async function applyUserCorrectDelta(
  userId: string,
  flippedToCorrect: number
) {
  if (!flippedToCorrect) return;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true, totalCorrect: true },
  });
  if (!user) return;
  const xpDelta = flippedToCorrect * 10;
  const nextXp = Math.max(0, user.xp + xpDelta);
  const nextCorrect = Math.max(0, user.totalCorrect + flippedToCorrect);
  await prisma.user.update({
    where: { id: userId },
    data: {
      xp: nextXp,
      totalCorrect: nextCorrect,
      level: levelFromXp(nextXp),
    },
  });
}

/**
 * Force one answer correct and rescore its session.
 * Returns how many answers flipped (0 or 1).
 */
export async function forceAnswerCorrect(answerId: string): Promise<{
  flipped: boolean;
  sessionId: string;
  userId: string;
  problemId: string;
  rawAnswer: string;
}> {
  const ans = await prisma.attemptAnswer.findUnique({
    where: { id: answerId },
    include: { session: { select: { id: true, userId: true } } },
  });
  if (!ans) throw new Error("Answer not found");

  const wasCorrect = ans.isCorrect === true && !ans.voided;
  if (!wasCorrect) {
    await prisma.attemptAnswer.update({
      where: { id: answerId },
      data: {
        isCorrect: true,
        isSkipped: false,
        voided: false,
        gradedAt: new Date(),
      },
    });
    await rescoreSession(ans.sessionId);
    await applyUserCorrectDelta(ans.session.userId, 1);
  }

  return {
    flipped: !wasCorrect,
    sessionId: ans.sessionId,
    userId: ans.session.userId,
    problemId: ans.problemId,
    rawAnswer: ans.rawAnswer || "",
  };
}

async function markMatchingAnswersCorrect(
  problemId: string,
  rawAnswer: string
): Promise<{ answersChanged: number; sessionsRescored: number }> {
  const rows = await prisma.attemptAnswer.findMany({
    where: { problemId },
    include: { session: { select: { id: true, userId: true } } },
  });

  const sessionFlips = new Map<string, { userId: string; n: number }>();
  let answersChanged = 0;

  for (const row of rows) {
    if (!rawAnswersMatch(row.rawAnswer, rawAnswer)) continue;
    const wasCorrect = row.isCorrect === true && !row.voided;
    if (wasCorrect) continue;
    if (!(row.rawAnswer || "").trim() && !row.voided) continue;

    await prisma.attemptAnswer.update({
      where: { id: row.id },
      data: {
        isCorrect: true,
        isSkipped: false,
        voided: false,
        gradedAt: new Date(),
      },
    });
    answersChanged++;
    const prev = sessionFlips.get(row.sessionId) || {
      userId: row.session.userId,
      n: 0,
    };
    prev.n += 1;
    sessionFlips.set(row.sessionId, prev);
  }

  for (const [sessionId, { userId, n }] of sessionFlips) {
    await rescoreSession(sessionId);
    await applyUserCorrectDelta(userId, n);
  }

  return { answersChanged, sessionsRescored: sessionFlips.size };
}

async function regradeAllForProblem(problemId: string): Promise<{
  answersChanged: number;
  sessionsRescored: number;
}> {
  const problem = await prisma.problemBankItem.findUnique({
    where: { id: problemId },
  });
  if (!problem) throw new Error("Problem not found");

  const rows = await prisma.attemptAnswer.findMany({
    where: { problemId },
    include: {
      session: { select: { id: true, userId: true, contest: true } },
    },
  });

  const sessionFlips = new Map<string, { userId: string; n: number }>();
  let answersChanged = 0;

  for (const row of rows) {
    if (row.voided) continue;
    const raw = (row.rawAnswer || "").trim();
    if (!raw) {
      if (row.isCorrect != null || !row.isSkipped) {
        await prisma.attemptAnswer.update({
          where: { id: row.id },
          data: { isSkipped: true, isCorrect: null, points: 0 },
        });
      }
      continue;
    }

    const g = await gradeAnswer({
      answerType: problem.answerType,
      student: raw,
      canonical: problem.canonicalAnswer,
      tolerance: problem.tolerance,
      contest: row.session.contest,
      solutionMd: problem.solutionMd,
    });

    const wasCorrect = row.isCorrect === true;
    const nowCorrect = g.correct;
    if (wasCorrect === nowCorrect && row.isSkipped === false) continue;

    await prisma.attemptAnswer.update({
      where: { id: row.id },
      data: {
        isCorrect: nowCorrect,
        isSkipped: false,
        gradedAt: new Date(),
      },
    });

    const delta =
      wasCorrect && !nowCorrect ? -1 : !wasCorrect && nowCorrect ? 1 : 0;
    if (delta !== 0) {
      answersChanged++;
      const prev = sessionFlips.get(row.sessionId) || {
        userId: row.session.userId,
        n: 0,
      };
      prev.n += delta;
      sessionFlips.set(row.sessionId, prev);
    } else if (!sessionFlips.has(row.sessionId)) {
      // still need rescore if points might shift? only if correctness changed neighbors
      sessionFlips.set(row.sessionId, { userId: row.session.userId, n: 0 });
    }
  }

  // Always rescore sessions that had any answer touched for this problem
  const sessionsToScore = new Set(rows.map((r) => r.sessionId));
  for (const sessionId of sessionsToScore) {
    // Only rescore if we flipped something or want full consistency after canonical change
    if (sessionFlips.has(sessionId) || answersChanged > 0) {
      await rescoreSession(sessionId);
    }
  }

  // Apply user deltas only for non-zero flips
  const userDeltas = new Map<string, number>();
  for (const { userId, n } of sessionFlips.values()) {
    if (!n) continue;
    userDeltas.set(userId, (userDeltas.get(userId) || 0) + n);
  }
  for (const [userId, n] of userDeltas) {
    await applyUserCorrectDelta(userId, n);
  }

  // Count sessions we actually rescored
  const sessionsRescored =
    answersChanged > 0 ? sessionsToScore.size : sessionFlips.size;

  return { answersChanged, sessionsRescored };
}

/**
 * Instructor grade override with optional retroactive scope.
 */
export async function markAnswerCorrectWithScope(opts: {
  answerId: string;
  scope: MarkCorrectScope;
  actorId: string;
  actorRole: Role;
}): Promise<MarkCorrectResult> {
  const ans = await prisma.attemptAnswer.findUnique({
    where: { id: opts.answerId },
    include: {
      session: { select: { id: true, userId: true } },
      problem: true,
    },
  });
  if (!ans) throw new Error("Answer not found");

  await assertCanViewStudent(
    opts.actorId,
    opts.actorRole,
    ans.session.userId
  );

  if (opts.scope === "this") {
    const r = await forceAnswerCorrect(opts.answerId);
    await logAudit(opts.actorId, "mark_answer_correct", opts.answerId, {
      scope: "this",
      problemId: r.problemId,
      sessionId: r.sessionId,
    });
    return {
      ok: true,
      answersChanged: r.flipped ? 1 : 0,
      sessionsRescored: 1,
      problemUpdated: false,
      message: r.flipped
        ? "Marked correct and rescored this session."
        : "Already correct — session left unchanged.",
    };
  }

  if (opts.scope === "same_answer") {
    // Ensure seed answer is correct first
    await forceAnswerCorrect(opts.answerId);
    const raw = ans.rawAnswer || "";
    const bulk = await markMatchingAnswersCorrect(ans.problemId, raw);
    await logAudit(opts.actorId, "mark_answer_correct", opts.answerId, {
      scope: "same_answer",
      problemId: ans.problemId,
      answersChanged: bulk.answersChanged,
      sessionsRescored: bulk.sessionsRescored,
    });
    return {
      ok: true,
      answersChanged: bulk.answersChanged,
      sessionsRescored: bulk.sessionsRescored,
      problemUpdated: false,
      message: `Marked ${bulk.answersChanged} matching answer${
        bulk.answersChanged === 1 ? "" : "s"
      } correct across ${bulk.sessionsRescored} session${
        bulk.sessionsRescored === 1 ? "" : "s"
      }.`,
    };
  }

  // regrade_problem: append canonical + regrade everyone
  const { next, changed } = appendCanonicalAlternate(
    ans.problem.canonicalAnswer,
    ans.rawAnswer || ""
  );
  if (changed) {
    await prisma.problemBankItem.update({
      where: { id: ans.problemId },
      data: { canonicalAnswer: next },
    });
  }

  // Force this one correct even if regrade edge-cases miss
  await forceAnswerCorrect(opts.answerId);

  const bulk = await regradeAllForProblem(ans.problemId);

  await logAudit(opts.actorId, "mark_answer_correct", opts.answerId, {
    scope: "regrade_problem",
    problemId: ans.problemId,
    problemUpdated: changed,
    newCanonical: next,
    answersChanged: bulk.answersChanged,
    sessionsRescored: bulk.sessionsRescored,
  });

  return {
    ok: true,
    answersChanged: bulk.answersChanged,
    sessionsRescored: bulk.sessionsRescored,
    problemUpdated: changed,
    newCanonical: next,
    message: changed
      ? `Updated problem key and regraded ${bulk.answersChanged} answer${
          bulk.answersChanged === 1 ? "" : "s"
        } across ${bulk.sessionsRescored} session${
          bulk.sessionsRescored === 1 ? "" : "s"
        }.`
      : `Problem key already accepted this form. Regraded ${
          bulk.answersChanged
        } answer${bulk.answersChanged === 1 ? "" : "s"} across ${
          bulk.sessionsRescored
        } session${bulk.sessionsRescored === 1 ? "" : "s"}.`,
  };
}

export async function loadInstructorSession(
  sessionId: string,
  studentId: string,
  instructorId: string,
  role: Role
) {
  await assertCanViewStudent(instructorId, role, studentId);

  const session = await prisma.attemptSession.findFirst({
    where: { id: sessionId, userId: studentId },
    include: {
      user: { select: { id: true, name: true, username: true } },
      answers: {
        orderBy: { position: "asc" },
        include: {
          problem: {
            select: {
              id: true,
              promptMd: true,
              topic: true,
              answerType: true,
              canonicalAnswer: true,
              solutionMd: true,
            },
          },
        },
      },
    },
  });
  if (!session) return null;
  return session;
}
