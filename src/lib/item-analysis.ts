import type { ContestType } from "@prisma/client";
import { prisma } from "@/lib/db";

export type ItemAnalysisRow = {
  problemId: string;
  contest: ContestType;
  topic: string;
  promptPreview: string;
  difficulty: number;
  attempts: number;
  correct: number;
  wrong: number;
  skip: number;
  accuracy: number;
  commonWrong: string | null;
  commonWrongN: number;
};

export async function buildItemAnalysis(opts: {
  contest?: ContestType;
  assignmentId?: string;
  courseId?: string;
  /** All of the coach's courses. Empty array matches nobody. */
  courseIds?: string[];
  limit?: number;
}): Promise<ItemAnalysisRow[]> {
  if (opts.courseIds && !opts.courseIds.length) return [];

  const courseFilter = opts.courseIds?.length
    ? { courseId: { in: opts.courseIds } }
    : opts.courseId
      ? { courseId: opts.courseId }
      : null;

  const sessionWhere = {
    status: "SUBMITTED" as const,
    ...(opts.contest ? { contest: opts.contest } : {}),
    ...(opts.assignmentId ? { assignmentId: opts.assignmentId } : {}),
    ...(courseFilter
      ? { user: { enrollments: { some: courseFilter } } }
      : {}),
  };

  const grouped = await prisma.attemptAnswer.groupBy({
    by: ["problemId", "isCorrect", "isSkipped"],
    where: { session: sessionWhere },
    _count: { _all: true },
  });

  const map = new Map<
    string,
    { attempts: number; correct: number; wrong: number; skip: number }
  >();
  for (const g of grouped) {
    const cur = map.get(g.problemId) || {
      attempts: 0,
      correct: 0,
      wrong: 0,
      skip: 0,
    };
    const n = g._count._all;
    cur.attempts += n;
    if (g.isSkipped) cur.skip += n;
    else if (g.isCorrect) cur.correct += n;
    else cur.wrong += n;
    map.set(g.problemId, cur);
  }

  const limit = opts.limit ?? 80;
  const ranked = [...map.entries()]
    .map(([problemId, cur]) => {
      const graded = cur.correct + cur.wrong;
      return {
        problemId,
        ...cur,
        accuracy: graded ? Math.round((100 * cur.correct) / graded) : 0,
      };
    })
    .sort((a, b) => {
      if (a.attempts !== b.attempts) return b.attempts - a.attempts;
      return a.accuracy - b.accuracy;
    })
    .slice(0, limit);

  if (!ranked.length) return [];

  const ids = ranked.map((r) => r.problemId);
  const [problems, wrongs] = await Promise.all([
    prisma.problemBankItem.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        contest: true,
        topic: true,
        promptMd: true,
        difficulty: true,
      },
    }),
    prisma.attemptAnswer.groupBy({
      by: ["problemId", "rawAnswer"],
      where: {
        problemId: { in: ids },
        isSkipped: false,
        isCorrect: { not: true },
        NOT: { rawAnswer: "" },
        session: sessionWhere,
      },
      _count: { _all: true },
    }),
  ]);

  const problemById = new Map(problems.map((p) => [p.id, p]));
  const wrongBags = new Map<string, Map<string, number>>();
  for (const w of wrongs) {
    const raw = (w.rawAnswer || "").trim();
    if (!raw) continue;
    const bag = wrongBags.get(w.problemId) || new Map<string, number>();
    bag.set(raw, (bag.get(raw) || 0) + w._count._all);
    wrongBags.set(w.problemId, bag);
  }
  const wrongByProblem = new Map<string, { raw: string; n: number }>();
  for (const [problemId, bag] of wrongBags) {
    let best: { raw: string; n: number } | null = null;
    for (const [raw, n] of bag) {
      if (!best || n > best.n) best = { raw, n };
    }
    if (best) wrongByProblem.set(problemId, best);
  }

  return ranked.flatMap((r) => {
    const p = problemById.get(r.problemId);
    if (!p) return [];
    const miss = wrongByProblem.get(r.problemId);
    return [
      {
        problemId: r.problemId,
        contest: p.contest,
        topic: p.topic,
        promptPreview: (p.promptMd || "").replace(/\s+/g, " ").slice(0, 140),
        difficulty: p.difficulty,
        attempts: r.attempts,
        correct: r.correct,
        wrong: r.wrong,
        skip: r.skip,
        accuracy: r.accuracy,
        commonWrong: miss?.raw ?? null,
        commonWrongN: miss?.n ?? 0,
      },
    ];
  });
}
