import type { ContestType, PracticeMode, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { DEFAULT_RULES, parseRulesJson, scoreContest } from "@/lib/scoring";
import { gradeAnswer } from "@/lib/grade";
import { safeJsonParse } from "@/lib/utils";
import { logUsage } from "@/lib/usage";
import {
  assembleMockTest,
  type MockAssemblyMeta,
} from "@/lib/mock-assembly";
import { studentCourseProblemWhere } from "@/lib/course-bank";

export async function getDefaultScoringPack(contest: ContestType) {
  const pack = await prisma.scoringPack.findFirst({
    where: { contest, isDefault: true },
  });
  return pack;
}

export async function startPracticeSession(opts: {
  userId: string;
  contest: ContestType;
  mode: PracticeMode;
  /** Single topic (legacy) or multi-topic via `topics` */
  topicFilter?: string;
  topics?: string[];
  problemCount?: number;
  /** Override timer in seconds. 0 / omit = untimed (except CONTEST & default SPEED). */
  timeLimitSec?: number | null;
  difficultyMin?: number;
  difficultyMax?: number;
  assignmentId?: string;
  sourceYear?: number | null;
  sourceMeet?: string | null;
  /** Short mock from whatever the bank can fill; scales the timer. */
  scrimmage?: boolean;
  /** When false (default for full mock), refuse to start if the bank is short. */
  allowPartial?: boolean;
  /** Drill a fixed set (e.g. missed items from a mock). */
  fixedProblemIds?: string[];
  includeUntagged?: boolean;
}) {
  const metaRules = DEFAULT_RULES[opts.contest];
  const pack = await getDefaultScoringPack(opts.contest);
  const rules = pack
    ? parseRulesJson(pack.rulesJson, opts.contest)
    : metaRules;

  let assignedProblemIds: string[] | null = null;
  if (opts.assignmentId) {
    const assignment = await prisma.assignment.findUnique({
      where: { id: opts.assignmentId },
      include: { problems: { orderBy: { position: "asc" } } },
    });
    if (!assignment || assignment.publishState !== "PUBLISHED") {
      throw new Error("That assignment is not available");
    }
    const enrolled = assignment.courseId
      ? await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: opts.userId,
              courseId: assignment.courseId,
            },
          },
        })
      : true;
    if (!enrolled) throw new Error("You are not in the course for this assignment");
    if (assignment.problems.length) {
      assignedProblemIds = assignment.problems.map((p) => p.problemId);
    }
    opts.contest = assignment.contest;
    opts.mode = assignment.mode;
    if (assignment.kind === "MOCK") opts.mode = "CONTEST";
    if (assignment.topicFilter) opts.topicFilter = assignment.topicFilter;
    if (assignment.problemCount) opts.problemCount = assignment.problemCount;
    if (assignment.timeLimitSec) opts.timeLimitSec = assignment.timeLimitSec;
    if (assignment.sourceYear) opts.sourceYear = assignment.sourceYear;
    if (assignment.sourceMeet) opts.sourceMeet = assignment.sourceMeet;
    if (assignment.allowPartial) opts.allowPartial = true;
  }

  let count = opts.problemCount;
  if (opts.mode === "CONTEST" && !opts.scrimmage) count = rules.problemCount;
  if (opts.mode === "SPEED") count = count ?? Math.min(20, rules.problemCount);
  if (!count) count = opts.mode === "LEARN" ? 5 : 10;
  count = Math.min(80, Math.max(1, Math.round(count)));

  const topics = normalizeTopics(opts.topics, opts.topicFilter);
  const topicLabel = topics.length ? topics.join(", ") : "";

  const courseScope = assignedProblemIds
    ? {}
    : await studentCourseProblemWhere(opts.userId);

  const where: Prisma.ProblemBankItemWhereInput = {
    contest: opts.contest,
    status: "PUBLISHED",
    ...courseScope,
    ...(opts.fixedProblemIds?.length
      ? { id: { in: opts.fixedProblemIds } }
      : assignedProblemIds
        ? { id: { in: assignedProblemIds } }
        : {}),
    ...(!opts.fixedProblemIds?.length &&
    !assignedProblemIds &&
    opts.sourceYear &&
    !opts.includeUntagged
      ? { sourceYear: opts.sourceYear }
      : {}),
    ...(!opts.fixedProblemIds?.length &&
    !assignedProblemIds &&
    opts.sourceMeet &&
    !opts.includeUntagged
      ? { sourceMeet: opts.sourceMeet }
      : {}),
    ...(!opts.fixedProblemIds?.length &&
    !assignedProblemIds &&
    opts.includeUntagged &&
    (opts.sourceYear || opts.sourceMeet)
      ? {
          OR: [
            {
              ...(opts.sourceYear ? { sourceYear: opts.sourceYear } : {}),
              ...(opts.sourceMeet ? { sourceMeet: opts.sourceMeet } : {}),
            },
            { sourceYear: null, sourceMeet: "" },
          ],
        }
      : {}),
  };
  if (topics.length === 1) {
    where.topic = topics[0];
  } else if (topics.length > 1) {
    where.topic = { in: topics };
  }

  const dMin = clampDiff(opts.difficultyMin);
  const dMax = clampDiff(opts.difficultyMax);
  if (dMin != null || dMax != null) {
    where.difficulty = {
      ...(dMin != null ? { gte: dMin } : {}),
      ...(dMax != null ? { lte: dMax } : {}),
    };
  }

  const bank = await prisma.problemBankItem.findMany({
    where,
    orderBy: [{ difficulty: "asc" }, { id: "asc" }],
  });

  if (!bank.length) {
    throw new Error(
      topics.length
        ? `No published problems for ${opts.contest} / ${topicLabel}`
        : `No published problems for ${opts.contest}`
    );
  }

  let selected = bank;
  let timeLimit: number | null = null;
  let metaJson = "{}";
  let sessionTopicLabel = topicLabel;

  if (opts.mode === "CONTEST") {
    if (assignedProblemIds?.length) {
      const byId = new Map(bank.map((p) => [p.id, p]));
      selected = assignedProblemIds
        .map((id) => byId.get(id))
        .filter((p): p is (typeof bank)[number] => !!p);
      timeLimit = rules.timeLimitSec;
      metaJson = JSON.stringify({
        kind: "mock",
        contest: opts.contest,
        targetCount: assignedProblemIds.length,
        actualCount: selected.length,
        partial: selected.length < rules.problemCount,
        pendingStart: true,
        timeLimitSec: rules.timeLimitSec,
        assignmentId: opts.assignmentId,
      } satisfies Partial<MockAssemblyMeta> & { assignmentId?: string });
      sessionTopicLabel =
        selected.length < rules.problemCount
          ? `Assigned mock · ${selected.length}/${rules.problemCount}`
          : "Assigned mock";
    } else {
    // Soft de-dupe: avoid problems from recent contest mocks
    const recent = await prisma.attemptSession.findMany({
      where: {
        userId: opts.userId,
        contest: opts.contest,
        mode: "CONTEST",
        status: "SUBMITTED",
      },
      orderBy: { submittedAt: "desc" },
      take: 8,
      select: { problemIdsJson: true },
    });
    const recentIds: string[] = [];
    for (const r of recent) {
      const ids = safeJsonParse<string[]>(r.problemIdsJson, []);
      recentIds.push(...ids);
    }

    const draftCount = await prisma.problemBankItem.count({
      where: {
        contest: opts.contest,
        status: "DRAFT",
        ...courseScope,
        ...(opts.contest === "MATHEMATICS"
          ? { answerType: "MULTIPLE_CHOICE" as const }
          : {}),
      },
    });

    const assembled = assembleMockTest({
      contest: opts.contest,
      bank,
      targetCount: rules.problemCount,
      timeLimitSec: rules.timeLimitSec,
      recentProblemIds: recentIds,
      draftCount,
    });

    if (assembled.meta.partial && !opts.scrimmage && !opts.allowPartial) {
      throw new Error(
        assembled.meta.bankHint ||
          `Full mock needs ${assembled.meta.targetCount} published problems; bank has ${assembled.meta.actualCount}. Start a short scrimmage or ask your coach to publish more items.`
      );
    }

    const idSet = new Set(assembled.problems.map((p) => p.id));
    selected = bank
      .filter((p) => idSet.has(p.id))
      .sort(
        (a, b) =>
          assembled.problems.findIndex((x) => x.id === a.id) -
          assembled.problems.findIndex((x) => x.id === b.id)
      );
    // Preserve assembly order exactly
    const byId = new Map(bank.map((p) => [p.id, p]));
    selected = assembled.problems
      .map((p) => byId.get(p.id))
      .filter((p): p is (typeof bank)[number] => !!p);

    // Timer starts only after preflight "Begin mock"
    timeLimit = rules.timeLimitSec;
    if (opts.scrimmage && assembled.meta.partial && assembled.meta.targetCount) {
      const ratio = assembled.meta.actualCount / assembled.meta.targetCount;
      timeLimit = Math.max(180, Math.round(rules.timeLimitSec * ratio));
      assembled.meta.timeLimitSec = timeLimit;
    }
    metaJson = JSON.stringify({
      ...assembled.meta,
      scrimmage: !!opts.scrimmage,
    });
    sessionTopicLabel = assembled.meta.partial
      ? `${opts.scrimmage ? "Scrimmage" : "Mock"} · ${assembled.meta.actualCount}/${assembled.meta.targetCount}`
      : "Mock · full";
    }
  } else {
    if (opts.fixedProblemIds?.length) {
      const byId = new Map(bank.map((p) => [p.id, p]));
      selected = opts.fixedProblemIds
        .map((id) => byId.get(id))
        .filter((p): p is (typeof bank)[number] => !!p);
      sessionTopicLabel = "Missed items";
    } else {
    // shuffle sample for Learn / Drill / Speed
    const shuffled = [...bank].sort(() => Math.random() - 0.5);
    selected = shuffled.slice(0, Math.min(count, shuffled.length));
    }

    if (opts.timeLimitSec != null && opts.timeLimitSec > 0) {
      timeLimit = Math.min(90 * 60, Math.max(30, Math.round(opts.timeLimitSec)));
    } else if (
      opts.mode === "SPEED" &&
      (opts.timeLimitSec == null || opts.timeLimitSec === undefined)
    ) {
      timeLimit = Math.max(
        60,
        Math.round(
          (rules.timeLimitSec / rules.problemCount) * selected.length * 1.2
        )
      );
    }
  }

  // CONTEST: endsAt null until begin; others start immediately when timed
  const endsAt =
    opts.mode === "CONTEST"
      ? null
      : timeLimit
        ? new Date(Date.now() + timeLimit * 1000)
        : null;

  const session = await prisma.attemptSession.create({
    data: {
      userId: opts.userId,
      assignmentId: opts.assignmentId,
      contest: opts.contest,
      mode: opts.mode,
      topicFilter: sessionTopicLabel,
      endsAt,
      problemIdsJson: JSON.stringify(selected.map((p) => p.id)),
      scoringPackId: pack?.id,
      maxPossible: selected.length * rules.correctPoints,
      metaJson,
    },
  });

  await prisma.attemptAnswer.createMany({
    data: selected.map((p, i) => ({
      sessionId: session.id,
      problemId: p.id,
      position: i,
      isSkipped: true,
    })),
  });

  await logUsage(opts.userId, "session_start", {
    sessionId: session.id,
    contest: opts.contest,
    mode: opts.mode,
    topic: sessionTopicLabel,
    count: selected.length,
    timeLimitSec: timeLimit,
  });

  return { session, problems: selected, rules };
}

/** Arm the mock timer after preflight. */
export async function beginMockSession(sessionId: string, userId: string) {
  const session = await prisma.attemptSession.findFirst({
    where: { id: sessionId, userId },
  });
  if (!session) throw new Error("Session not found");
  if (session.status === "SUBMITTED") {
    throw new Error("Already submitted");
  }
  if (session.mode !== "CONTEST") {
    throw new Error("Only mock tests use preflight begin");
  }
  if (session.endsAt) {
    // Already started — return current endsAt
    return session;
  }

  const meta = safeJsonParse<Partial<MockAssemblyMeta>>(session.metaJson, {});
  const pack = session.scoringPackId
    ? await prisma.scoringPack.findUnique({ where: { id: session.scoringPackId } })
    : await getDefaultScoringPack(session.contest);
  const rules = pack
    ? parseRulesJson(pack.rulesJson, session.contest)
    : DEFAULT_RULES[session.contest];

  const timeLimitSec = meta.timeLimitSec || rules.timeLimitSec;
  const endsAt = new Date(Date.now() + timeLimitSec * 1000);
  const nextMeta: MockAssemblyMeta = {
    kind: "mock",
    contest: session.contest,
    targetCount: meta.targetCount ?? rules.problemCount,
    actualCount: meta.actualCount ?? rules.problemCount,
    partial: meta.partial ?? false,
    pendingStart: false,
    timeLimitSec,
    sections: meta.sections,
    difficultyQuartiles: meta.difficultyQuartiles,
  };

  return prisma.attemptSession.update({
    where: { id: sessionId },
    data: {
      endsAt,
      startedAt: new Date(),
      metaJson: JSON.stringify(nextMeta),
    },
  });
}

function normalizeTopics(
  topics: string[] | undefined,
  legacy?: string
): string[] {
  const fromArr = (topics || [])
    .map((t) => String(t || "").trim())
    .filter(Boolean);
  if (fromArr.length) return [...new Set(fromArr)];
  const single = String(legacy || "").trim();
  if (!single) return [];
  // support comma-separated legacy filter
  return [...new Set(single.split(",").map((t) => t.trim()).filter(Boolean))];
}

function clampDiff(n: number | undefined): number | undefined {
  if (n == null || Number.isNaN(Number(n))) return undefined;
  return Math.min(5, Math.max(1, Math.round(Number(n))));
}

/** Soft grace for answer writes (covers auto-submit flush after 0:00). */
const TIMER_ANSWER_GRACE_MS = 15_000;

/** True if answer writes should be rejected (timer hard-expired). */
export function sessionTimerExpired(
  endsAt: Date | null | undefined,
  now = Date.now()
): boolean {
  if (!endsAt) return false;
  return now > new Date(endsAt).getTime() + TIMER_ANSWER_GRACE_MS;
}

/**
 * Recompute points + session aggregates from current answer correctness.
 * Does not re-grade from canonical, change status, or award XP.
 */
export async function rescoreSession(sessionId: string) {
  const session = await prisma.attemptSession.findUnique({
    where: { id: sessionId },
    include: {
      answers: { orderBy: { position: "asc" } },
    },
  });
  if (!session) throw new Error("Session not found");

  const pack = session.scoringPackId
    ? await prisma.scoringPack.findUnique({ where: { id: session.scoringPackId } })
    : await getDefaultScoringPack(session.contest);
  const rules = pack
    ? parseRulesJson(pack.rulesJson, session.contest)
    : DEFAULT_RULES[session.contest];

  const outcomes = session.answers.map((a) => ({
    position: a.position,
    answered: !!(a.rawAnswer || "").trim() || a.voided,
    isCorrect: a.voided ? false : a.isCorrect,
  }));

  const breakdown = scoreContest(outcomes, rules);

  for (const row of breakdown.perProblem) {
    const ans = session.answers.find((a) => a.position === row.position);
    if (ans) {
      await prisma.attemptAnswer.update({
        where: { id: ans.id },
        data: { points: row.points },
      });
    }
  }

  await prisma.attemptSession.update({
    where: { id: sessionId },
    data: {
      totalScore: breakdown.totalScore,
      maxPossible: breakdown.maxPossible,
      correctCount: breakdown.correctCount,
      wrongCount: breakdown.wrongCount,
      skipCount: breakdown.skipCount,
      scoreJson: JSON.stringify(breakdown),
    },
  });

  return breakdown;
}

export async function submitSession(sessionId: string, userId: string) {
  const session = await prisma.attemptSession.findFirst({
    where: { id: sessionId, userId },
    include: {
      answers: { include: { problem: true }, orderBy: { position: "asc" } },
    },
  });
  if (!session) throw new Error("Session not found");
  if (session.status === "SUBMITTED") {
    const { prepareSolutionMd } = await import("@/lib/grade");
    const perProblemFeedback: Record<
      string,
      { correct: boolean; points: number; solutionMd?: string }
    > = {};
    for (const a of session.answers) {
      perProblemFeedback[a.problemId] = {
        correct: !!a.isCorrect,
        points: a.points ?? 0,
        solutionMd:
          prepareSolutionMd(a.problem.solutionMd, session.contest) ||
          undefined,
      };
    }
    return {
      score: safeJsonParse(session.scoreJson, {
        totalScore: session.totalScore,
        maxPossible: session.maxPossible,
        correctCount: session.correctCount,
        wrongCount: session.wrongCount,
        skipCount: session.skipCount,
        attemptedCount: session.answers.filter(
          (a) => !!(a.rawAnswer || "").trim() || a.voided
        ).length,
      }),
      perProblemFeedback,
      session,
    };
  }

  // CONTEST must begin before submit (unless empty edge case)
  if (session.mode === "CONTEST" && !session.endsAt) {
    throw new Error("Begin the mock test before submitting");
  }

  const pack = session.scoringPackId
    ? await prisma.scoringPack.findUnique({ where: { id: session.scoringPackId } })
    : await getDefaultScoringPack(session.contest);
  const rules = pack
    ? parseRulesJson(pack.rulesJson, session.contest)
    : DEFAULT_RULES[session.contest];

  // grade unanswered/ungraded
  for (const ans of session.answers) {
    if (ans.voided) {
      await prisma.attemptAnswer.update({
        where: { id: ans.id },
        data: {
          isSkipped: false,
          isCorrect: false,
          rawAnswer: ans.rawAnswer || "",
          gradedAt: new Date(),
        },
      });
      continue;
    }
    const raw = ans.rawAnswer.trim();
    if (!raw) {
      await prisma.attemptAnswer.update({
        where: { id: ans.id },
        data: { isSkipped: true, isCorrect: null, points: 0 },
      });
      continue;
    }
    const g = await gradeAnswer({
      answerType: ans.problem.answerType,
      student: raw,
      canonical: ans.problem.canonicalAnswer,
      tolerance: ans.problem.tolerance,
      contest: session.contest,
      solutionMd: ans.problem.solutionMd,
    });
    await prisma.attemptAnswer.update({
      where: { id: ans.id },
      data: {
        isSkipped: false,
        isCorrect: g.correct,
        gradedAt: new Date(),
      },
    });
  }

  const refreshed = await prisma.attemptAnswer.findMany({
    where: { sessionId },
    include: { problem: true },
    orderBy: { position: "asc" },
  });

  const outcomes = refreshed.map((a) => ({
    position: a.position,
    // Voided counts as attempted wrong (no-erase mark-out)
    answered: !!(a.rawAnswer || "").trim() || a.voided,
    isCorrect: a.voided ? false : a.isCorrect,
  }));

  const breakdown = scoreContest(outcomes, rules);

  // attach points to answers
  for (const row of breakdown.perProblem) {
    const ans = refreshed.find((a) => a.position === row.position);
    if (ans) {
      await prisma.attemptAnswer.update({
        where: { id: ans.id },
        data: { points: row.points },
      });
    }
  }

  const xp = breakdown.correctCount * 10 + (session.mode === "CONTEST" ? 50 : 0);

  const meta = safeJsonParse<Record<string, unknown>>(session.metaJson, {});
  const timedOut =
    !!session.endsAt && Date.now() >= new Date(session.endsAt).getTime();

  await prisma.attemptSession.update({
    where: { id: sessionId },
    data: {
      status: "SUBMITTED",
      submittedAt: new Date(),
      totalScore: breakdown.totalScore,
      maxPossible: breakdown.maxPossible,
      correctCount: breakdown.correctCount,
      wrongCount: breakdown.wrongCount,
      skipCount: breakdown.skipCount,
      scoreJson: JSON.stringify(breakdown),
      xpEarned: xp,
      metaJson: JSON.stringify({ ...meta, timedOut, pendingStart: false }),
    },
  });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true },
  });
  const nextXp = (user?.xp ?? 0) + xp;
  const { levelFromXp } = await import("@/lib/student-performance");
  const nextLevel = levelFromXp(nextXp);

  await prisma.user.update({
    where: { id: userId },
    data: {
      xp: { increment: xp },
      totalCorrect: { increment: breakdown.correctCount },
      level: nextLevel,
    },
  });

  await logUsage(userId, "session_submit", {
    sessionId,
    score: breakdown.totalScore,
    mode: session.mode,
  });

  const { prepareSolutionMd } = await import("@/lib/grade");
  const perProblemFeedback: Record<
    string,
    { correct: boolean; points: number; solutionMd?: string }
  > = {};
  for (const a of refreshed) {
    const pts =
      breakdown.perProblem.find((p) => p.position === a.position)?.points ?? 0;
    perProblemFeedback[a.problemId] = {
      correct: !!a.isCorrect && !a.voided,
      points: pts,
      solutionMd:
        prepareSolutionMd(a.problem.solutionMd, session.contest) || undefined,
    };
  }

  return { score: breakdown, perProblemFeedback };
}
