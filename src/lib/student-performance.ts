import type { ContestType, PracticeMode } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  MIN_RANK_ATTEMPTS,
  MIN_PROBLEM_ATTEMPTS,
} from "@/lib/performance-format";

export {
  MIN_RANK_ATTEMPTS,
  MIN_PROBLEM_ATTEMPTS,
  contestDisplayName,
  levelFromXp,
  masteryBand,
  type MasteryBand,
} from "@/lib/performance-format";
const RECENT_DAYS = 14;
const RECENT_CAP = 20;

export type TopicTrend = "up" | "flat" | "down" | "new";

export type TopicStat = {
  contest: ContestType;
  topic: string;
  attempts: number;
  correct: number;
  wrong: number;
  accuracy: number;
  recentAccuracy: number;
  masteryScore: number;
  rank: number | null;
  ranked: boolean;
  trend: TopicTrend;
};

export type ProblemStat = {
  problemId: string;
  contest: ContestType;
  topic: string;
  promptPreview: string;
  difficulty: number;
  attempts: number;
  correct: number;
  wrong: number;
  accuracy: number;
};

export type ContestStat = {
  contest: ContestType;
  sessions: number;
  attempts: number;
  correct: number;
  accuracy: number;
  avgScorePct: number;
  masteryScore: number;
  rank: number | null;
  weakTopics: string[];
  strongTopics: string[];
};

export type PracticeRecommendation = {
  contest: ContestType;
  mode: "LEARN" | "DRILL" | "SPEED";
  problemCount: number;
  timeLimitSec: number | null;
  topics: string[];
  difficultyMin: number;
  difficultyMax: number;
  rationale: string;
  confidence: "low" | "medium" | "high";
};

export type SessionSummary = {
  id: string;
  contest: ContestType;
  mode: PracticeMode;
  totalScore: number;
  maxPossible: number;
  submittedAt: string | null;
};

export type StudentPerformance = {
  overall: {
    sessions: number;
    answers: number;
    correct: number;
    accuracy: number;
    xp: number;
    level: number;
    avgScorePct: number | null;
  };
  contests: ContestStat[];
  topics: TopicStat[];
  mostMissed: ProblemStat[];
  mostMastered: ProblemStat[];
  struggles: TopicStat[];
  strengths: TopicStat[];
  recentSessions: SessionSummary[];
  coldStart: boolean;
};

export type AnswerRow = {
  isCorrect: boolean;
  problemId: string;
  submittedAt: Date | null;
  problem: {
    id: string;
    contest: ContestType;
    topic: string;
    difficulty: number;
    promptMd: string;
  };
};

/** Pure aggregation — also used in tests without Prisma. */
export function aggregatePerformance(
  rows: AnswerRow[],
  sessions: {
    id: string;
    contest: ContestType;
    mode: PracticeMode;
    totalScore: number;
    maxPossible: number;
    submittedAt: Date | null;
  }[],
  user: { xp: number; level: number },
  opts?: { contest?: ContestType }
): Omit<StudentPerformance, never> {
  const filtered = opts?.contest
    ? rows.filter((r) => r.problem.contest === opts.contest)
    : rows;

  const now = Date.now();
  const recentCutoff = now - RECENT_DAYS * 24 * 60 * 60 * 1000;

  type Acc = {
    contest: ContestType;
    topic: string;
    correct: number;
    wrong: number;
    recentCorrect: number;
    recentTotal: number;
    recentChrono: { correct: boolean; t: number }[];
  };

  const topicMap = new Map<string, Acc>();
  const problemMap = new Map<
    string,
    {
      problemId: string;
      contest: ContestType;
      topic: string;
      promptPreview: string;
      difficulty: number;
      correct: number;
      wrong: number;
    }
  >();

  for (const r of filtered) {
    const contest = r.problem.contest;
    const topic = r.problem.topic?.trim() || "General";
    const tKey = `${contest}|${topic}`;
    const acc = topicMap.get(tKey) || {
      contest,
      topic,
      correct: 0,
      wrong: 0,
      recentCorrect: 0,
      recentTotal: 0,
      recentChrono: [],
    };
    if (r.isCorrect) acc.correct++;
    else acc.wrong++;

    const t = r.submittedAt?.getTime() ?? 0;
    acc.recentChrono.push({ correct: r.isCorrect, t });
    topicMap.set(tKey, acc);

    const p = problemMap.get(r.problemId) || {
      problemId: r.problemId,
      contest,
      topic,
      promptPreview: (r.problem.promptMd || "").replace(/\s+/g, " ").slice(0, 120),
      difficulty: r.problem.difficulty || 3,
      correct: 0,
      wrong: 0,
    };
    if (r.isCorrect) p.correct++;
    else p.wrong++;
    problemMap.set(r.problemId, p);
  }

  // Recent accuracy: prefer last RECENT_CAP attempts, else last RECENT_DAYS
  const topics: TopicStat[] = [];
  for (const acc of topicMap.values()) {
    const attempts = acc.correct + acc.wrong;
    const accuracy = attempts ? Math.round((100 * acc.correct) / attempts) : 0;

    const chrono = [...acc.recentChrono].sort((a, b) => b.t - a.t);
    const byCount = chrono.slice(0, RECENT_CAP);
    const byTime = chrono.filter((x) => x.t >= recentCutoff);
    const recentSlice = byCount.length >= 3 ? byCount : byTime.length ? byTime : byCount;
    const recentTotal = recentSlice.length;
    const recentCorrect = recentSlice.filter((x) => x.correct).length;
    const recentAccuracy = recentTotal
      ? Math.round((100 * recentCorrect) / recentTotal)
      : accuracy;

    const volumeBonus = Math.min(100, (attempts / 15) * 100);
    const masteryScore =
      attempts < MIN_RANK_ATTEMPTS
        ? accuracy * 0.5 // demote unranked for sorting among unranked only
        : 0.6 * accuracy + 0.25 * recentAccuracy + 0.15 * volumeBonus;

    let trend: TopicTrend = "new";
    if (attempts >= MIN_RANK_ATTEMPTS && recentTotal >= 3) {
      const delta = recentAccuracy - accuracy;
      if (delta >= 8) trend = "up";
      else if (delta <= -8) trend = "down";
      else trend = "flat";
    } else if (attempts > 0 && attempts < MIN_RANK_ATTEMPTS) {
      trend = "new";
    }

    topics.push({
      contest: acc.contest,
      topic: acc.topic,
      attempts,
      correct: acc.correct,
      wrong: acc.wrong,
      accuracy,
      recentAccuracy,
      masteryScore: Math.round(masteryScore * 10) / 10,
      rank: null,
      ranked: attempts >= MIN_RANK_ATTEMPTS,
      trend,
    });
  }

  // Rank topics with enough samples
  const rankedTopics = topics
    .filter((t) => t.ranked)
    .sort((a, b) => b.masteryScore - a.masteryScore);
  rankedTopics.forEach((t, i) => {
    t.rank = i + 1;
  });
  topics
    .filter((t) => !t.ranked)
    .sort((a, b) => b.attempts - a.attempts || b.accuracy - a.accuracy);

  // Full list: ranked first by rank, then unranked
  topics.sort((a, b) => {
    if (a.ranked && b.ranked) return (a.rank ?? 99) - (b.rank ?? 99);
    if (a.ranked) return -1;
    if (b.ranked) return 1;
    return b.attempts - a.attempts;
  });

  // Contest rollups
  const sessionByContest = new Map<
    ContestType,
    { n: number; score: number; max: number }
  >();
  for (const s of sessions) {
    if (opts?.contest && s.contest !== opts.contest) continue;
    const cur = sessionByContest.get(s.contest) || { n: 0, score: 0, max: 0 };
    cur.n++;
    cur.score += s.totalScore;
    cur.max += s.maxPossible;
    sessionByContest.set(s.contest, cur);
  }

  const contestIds = new Set<ContestType>();
  for (const t of topics) contestIds.add(t.contest);
  for (const s of sessions) {
    if (!opts?.contest || s.contest === opts.contest) contestIds.add(s.contest);
  }

  const contests: ContestStat[] = [];
  for (const contest of contestIds) {
    const tList = topics.filter((t) => t.contest === contest);
    const attempts = tList.reduce((s, t) => s + t.attempts, 0);
    const correct = tList.reduce((s, t) => s + t.correct, 0);
    const accuracy = attempts ? Math.round((100 * correct) / attempts) : 0;
    const sess = sessionByContest.get(contest);
    const avgScorePct =
      sess && sess.max
        ? Math.round((100 * sess.score) / sess.max)
        : accuracy;
    const rankedOnly = tList.filter((t) => t.ranked);
    const masteryScore =
      rankedOnly.length > 0
        ? rankedOnly.reduce((s, t) => s + t.masteryScore, 0) / rankedOnly.length
        : accuracy * 0.5;

    const sorted = [...tList].sort((a, b) => a.masteryScore - b.masteryScore);
    const weakTopics = sorted
      .filter((t) => t.attempts >= 1)
      .slice(0, 3)
      .map((t) => t.topic);
    const strongTopics = [...sorted]
      .reverse()
      .filter((t) => t.ranked)
      .slice(0, 3)
      .map((t) => t.topic);

    contests.push({
      contest,
      sessions: sess?.n ?? 0,
      attempts,
      correct,
      accuracy,
      avgScorePct,
      masteryScore: Math.round(masteryScore * 10) / 10,
      rank: null,
      weakTopics,
      strongTopics,
    });
  }

  contests.sort((a, b) => b.masteryScore - a.masteryScore);
  contests.forEach((c, i) => {
    c.rank = c.attempts > 0 ? i + 1 : null;
  });

  const problemStats: ProblemStat[] = [...problemMap.values()].map((p) => {
    const attempts = p.correct + p.wrong;
    return {
      ...p,
      attempts,
      accuracy: attempts ? Math.round((100 * p.correct) / attempts) : 0,
    };
  });

  const mostMissed = problemStats
    .filter((p) => p.attempts >= MIN_PROBLEM_ATTEMPTS && p.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong || a.accuracy - b.accuracy)
    .slice(0, 8);

  const mostMastered = problemStats
    .filter((p) => p.attempts >= MIN_PROBLEM_ATTEMPTS && p.correct >= 2)
    .sort((a, b) => b.accuracy - a.accuracy || b.correct - a.correct)
    .slice(0, 8);

  const rankedForBands = topics.filter((t) => t.ranked);
  const struggles = [...rankedForBands]
    .sort((a, b) => a.masteryScore - b.masteryScore)
    .slice(0, 5);
  const strengths = [...rankedForBands]
    .sort((a, b) => b.masteryScore - a.masteryScore)
    .slice(0, 5);

  // If nothing ranked yet, use highest-volume wrong topics as struggles
  if (!struggles.length) {
    struggles.push(
      ...[...topics]
        .filter((t) => t.wrong > 0)
        .sort((a, b) => a.accuracy - b.accuracy)
        .slice(0, 5)
    );
  }

  const totalAnswers = filtered.length;
  const totalCorrect = filtered.filter((r) => r.isCorrect).length;
  const coldStart = totalAnswers < 5;

  const sessList = sessions.filter(
    (s) => !opts?.contest || s.contest === opts.contest
  );
  const avgScorePct =
    sessList.length > 0
      ? Math.round(
          sessList.reduce(
            (s, x) =>
              s + (x.maxPossible ? (100 * x.totalScore) / x.maxPossible : 0),
            0
          ) / sessList.length
        )
      : null;

  return {
    overall: {
      sessions: sessList.length,
      answers: totalAnswers,
      correct: totalCorrect,
      accuracy: totalAnswers
        ? Math.round((100 * totalCorrect) / totalAnswers)
        : 0,
      xp: user.xp,
      level: user.level,
      avgScorePct,
    },
    contests,
    topics,
    mostMissed,
    mostMastered,
    struggles,
    strengths,
    recentSessions: sessList.slice(0, 15).map((s) => ({
      id: s.id,
      contest: s.contest,
      mode: s.mode,
      totalScore: s.totalScore,
      maxPossible: s.maxPossible,
      submittedAt: s.submittedAt?.toISOString() ?? null,
    })),
    coldStart,
  };
}

export async function buildStudentPerformance(
  userId: string,
  opts?: { contest?: ContestType }
): Promise<StudentPerformance> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true, level: true },
  });
  if (!user) {
    return aggregatePerformance([], [], { xp: 0, level: 1 }, opts);
  }

  const [answers, sessions] = await Promise.all([
    prisma.attemptAnswer.findMany({
      where: {
        session: { userId, status: "SUBMITTED" },
        isCorrect: { not: null },
      },
      select: {
        isCorrect: true,
        problemId: true,
        session: { select: { submittedAt: true } },
        problem: {
          select: {
            id: true,
            contest: true,
            topic: true,
            difficulty: true,
            promptMd: true,
          },
        },
      },
    }),
    prisma.attemptSession.findMany({
      where: { userId, status: "SUBMITTED" },
      orderBy: { submittedAt: "desc" },
      select: {
        id: true,
        contest: true,
        mode: true,
        totalScore: true,
        maxPossible: true,
        submittedAt: true,
      },
    }),
  ]);

  const rows: AnswerRow[] = answers.map((a) => ({
    isCorrect: !!a.isCorrect,
    problemId: a.problemId,
    submittedAt: a.session.submittedAt,
    problem: {
      id: a.problem.id,
      contest: a.problem.contest,
      topic: a.problem.topic || "General",
      difficulty: a.problem.difficulty ?? 3,
      promptMd: a.problem.promptMd,
    },
  }));

  return aggregatePerformance(rows, sessions, user, opts);
}


