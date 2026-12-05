import type { ContestType } from "@prisma/client";
import { CONTESTS, CONTEST_LIST } from "@/lib/contests";
import {
  buildStudentPerformance,
  type PracticeRecommendation,
  type StudentPerformance,
  type TopicStat,
} from "@/lib/student-performance";
import { MIN_RANK_ATTEMPTS } from "@/lib/performance-format";
import { enabledContests, enabledTopics } from "@/lib/course-settings";
import { getStudentCourseContext } from "@/lib/course-context";
import { signedContestList } from "@/lib/student-contests";

export type RecommendOptions = {
  contest?: ContestType;
  /** Override enabled topics (tests) */
  enabledByContest?: Partial<Record<ContestType, string[]>>;
  /** Skip a second full answer scan when the caller already loaded this. */
  perf?: StudentPerformance;
};

/** Strong enough that we should leave this topic alone for a while */
const MASTERY_SKIP_ACC = 80;
const MASTERY_SKIP_ATTEMPTS = 5;
/** Soft “ok” — not the focus unless nothing else needs work */
const SOLID_ACC = 70;

/**
 * Build a smart practice plan from performance data.
 * Pure if `perf` + `enabledByContest` provided; otherwise loads from DB.
 */
export async function recommendPractice(
  userId: string,
  opts: RecommendOptions = {}
): Promise<PracticeRecommendation> {
  const perf =
    opts.perf ??
    (await buildStudentPerformance(userId, {
      contest: opts.contest,
    }));

  let enabledByContest = opts.enabledByContest;
  let contestHint = opts.contest;
  if (!enabledByContest) {
    const { settings, signups } = await getStudentCourseContext(userId);
    const signed = signedContestList(enabledContests(settings), signups);
    const allowed = signed.length ? signed : enabledContests(settings);
    enabledByContest = {};
    for (const c of CONTEST_LIST) {
      enabledByContest[c.id] = allowed.includes(c.id)
        ? enabledTopics(settings, c.id)
        : [];
    }
    if (!contestHint && signed.length === 1) contestHint = signed[0];
  }

  return recommendFromPerformance(perf, {
    contest: contestHint,
    enabledByContest,
  });
}

/**
 * Curriculum-style focus plan:
 * - Grow all topics together (don't keep drilling strengths)
 * - Prefer never/low practice → struggling → light review of soft spots
 * - Progress difficulty slowly; keep problem counts modest (5–10)
 */
export function recommendFromPerformance(
  perf: StudentPerformance,
  opts: {
    contest?: ContestType;
    enabledByContest?: Partial<Record<ContestType, string[]>>;
  } = {}
): PracticeRecommendation {
  const enabled = opts.enabledByContest || {};
  const contest = pickContest(perf, opts.contest, enabled);
  const enabledList =
    enabled[contest]?.length
      ? enabled[contest]!
      : CONTESTS[contest]?.topics || [];

  const topicStats = perf.topics.filter((t) => t.contest === contest);
  const byTopic = new Map(topicStats.map((t) => [t.topic, t]));

  // Score every enabled topic: higher = needs practice more
  const scored = enabledList.map((topic) => {
    const s = byTopic.get(topic);
    return { topic, stat: s, need: needScore(s) };
  });
  scored.sort((a, b) => b.need - a.need);

  const unpracticed = scored.filter((x) => !x.stat || x.stat.attempts === 0);
  const lightTouch = scored.filter(
    (x) => x.stat && x.stat.attempts > 0 && x.stat.attempts < MIN_RANK_ATTEMPTS
  );
  const struggling = scored.filter(
    (x) =>
      x.stat &&
      x.stat.attempts >= MIN_RANK_ATTEMPTS &&
      x.stat.accuracy < SOLID_ACC
  );
  const mastered = scored.filter(
    (x) =>
      x.stat &&
      x.stat.attempts >= MASTERY_SKIP_ATTEMPTS &&
      x.stat.accuracy >= MASTERY_SKIP_ACC
  );

  // Topics to practice: never use mastered unless nothing else left
  const candidates = scored.filter((x) => !isMastered(x.stat));
  const pool = candidates.length ? candidates : scored;

  // Balanced pick: 1–2 unpracticed/light first, then 1 struggle, avoid flooding one topic
  const focusTopics = pickBalancedTopics(pool, {
    unpracticed: unpracticed.map((x) => x.topic),
    light: lightTouch.map((x) => x.topic),
    struggling: struggling.map((x) => x.topic),
  });

  const focusStats = focusTopics
    .map((t) => byTopic.get(t))
    .filter(Boolean) as TopicStat[];

  // Curriculum stage from overall coverage (not “how bad is focus topic”)
  const stage = curriculumStage(perf, enabledList, byTopic, mastered.length);
  const plan = planForStage(stage, contest, focusTopics, focusStats, perf);

  return plan;
}

function isMastered(s: TopicStat | undefined): boolean {
  return !!(
    s &&
    s.attempts >= MASTERY_SKIP_ATTEMPTS &&
    s.accuracy >= MASTERY_SKIP_ACC
  );
}

/**
 * Higher = needs attention.
 * Mastered topics score near 0 so they fall off the plan.
 */
function needScore(s: TopicStat | undefined): number {
  if (!s || s.attempts === 0) return 100; // never touched
  if (s.attempts < MIN_RANK_ATTEMPTS) {
    // Started but not enough samples — still high priority
    return 85 - s.attempts * 5 + (100 - s.accuracy) * 0.15;
  }
  if (s.accuracy >= MASTERY_SKIP_ACC && s.attempts >= MASTERY_SKIP_ATTEMPTS) {
    // Strong — deprioritize hard
    return Math.max(0, 15 - (s.accuracy - MASTERY_SKIP_ACC) - s.attempts * 0.3);
  }
  if (s.accuracy < 50) return 90 + (50 - s.accuracy) * 0.4;
  if (s.accuracy < SOLID_ACC) return 55 + (SOLID_ACC - s.accuracy) * 0.8;
  // Soft solid (70–80): light maintain, not a focus
  return 25 + (100 - s.accuracy) * 0.2;
}

function pickBalancedTopics(
  pool: { topic: string; need: number }[],
  buckets: { unpracticed: string[]; light: string[]; struggling: string[] }
): string[] {
  const out: string[] = [];
  const take = (list: string[], n: number) => {
    for (const t of list) {
      if (out.length >= 3) break;
      if (out.includes(t)) continue;
      if (!pool.some((p) => p.topic === t)) continue;
      out.push(t);
      if (out.filter((x) => list.includes(x)).length >= n) break;
    }
  };

  // Experience first on new material, then shore up weak spots
  take(buckets.unpracticed, 2);
  take(buckets.light, 1);
  take(buckets.struggling, 2);

  // Fill from highest need if still short
  for (const p of pool) {
    if (out.length >= 2) break;
    if (!out.includes(p.topic)) out.push(p.topic);
  }

  // Prefer 2 topics for breadth; allow 1 only if that's all that exists
  return unique(out).slice(0, Math.min(3, Math.max(1, out.length >= 2 ? 2 : 1)));
}

type Stage =
  | "intro" // cold / mostly unpracticed
  | "foundations" // building coverage on easy items
  | "developing" // mixed mastery, still gaps
  | "expanding" // most topics touched, raise difficulty carefully
  | "polish"; // broadly solid — light speed, stretch topics only

function curriculumStage(
  perf: StudentPerformance,
  enabled: string[],
  byTopic: Map<string, TopicStat>,
  masteredCount: number
): Stage {
  if (perf.coldStart || perf.overall.answers < 8) return "intro";

  const touched = enabled.filter((t) => (byTopic.get(t)?.attempts || 0) > 0)
    .length;
  const coverage = enabled.length ? touched / enabled.length : 0;
  // Ranked topic under solid accuracy — even a single gap must not jump to polish/SPEED
  const rankedWeak = enabled.filter((t) => {
    const s = byTopic.get(t);
    return s && s.ranked && s.accuracy < SOLID_ACC;
  }).length;

  if (coverage < 0.4) return "foundations";
  if (coverage < 0.75 || rankedWeak >= 1) return "developing";
  if (masteredCount < enabled.length * 0.5) return "expanding";
  return "polish";
}

function planForStage(
  stage: Stage,
  contest: ContestType,
  topics: string[],
  focusStats: TopicStat[],
  perf: StudentPerformance
): PracticeRecommendation {
  const shortName = CONTESTS[contest]?.shortName || contest;
  const topicLabel = topics.join(", ") || shortName;
  const conf = confidenceFromSamples(focusStats, perf.overall.answers);
  const meta = CONTESTS[contest];

  switch (stage) {
    case "intro":
      return {
        contest,
        mode: "LEARN",
        problemCount: 5,
        timeLimitSec: null,
        topics,
        difficultyMin: 1,
        difficultyMax: 2,
        rationale: `Easy first set on ${topicLabel} — 5 untimed Learn questions so it actually clicks.`,
        confidence: conf,
      };

    case "foundations":
      return {
        contest,
        mode: "LEARN",
        problemCount: 6,
        timeLimitSec: null,
        topics,
        difficultyMin: 1,
        difficultyMax: 3,
        rationale: `Keep rolling on ${topicLabel}. Six easier Learn questions to cover more ground.`,
        confidence: conf,
      };

    case "developing": {
      // Stay modest on count — fix gaps, don't pile volume
      const stillRough = focusStats.some(
        (s) => s.accuracy < 55 || s.attempts < MIN_RANK_ATTEMPTS
      );
      return {
        contest,
        mode: stillRough ? "LEARN" : "DRILL",
        problemCount: stillRough ? 6 : 8,
        timeLimitSec: null,
        topics,
        difficultyMin: 1,
        difficultyMax: stillRough ? 3 : 4,
        rationale: stillRough
          ? `${topicLabel} is still shaky. Six untimed Learn questions before the hard stuff.`
          : `${topicLabel} is costing you points. Eight drills, mid difficulty.`,
        confidence: conf,
      };
    }

    case "expanding":
      return {
        contest,
        mode: "DRILL",
        problemCount: 8,
        timeLimitSec: null,
        topics,
        difficultyMin: 2,
        difficultyMax: 4,
        rationale: `Most of ${shortName} is moving. Drill ${topicLabel} (8 Q) — the part that is not easy yet.`,
        confidence: conf,
      };

    case "polish": {
      // Do NOT default to hammering strong arithmetic — stretch remaining soft topics
      const minutes = Math.max(
        5,
        Math.round((meta.timeLimitSec / meta.problemCount) * 8 * 1.1) / 60
      );
      return {
        contest,
        mode: "SPEED",
        problemCount: 8,
        timeLimitSec: Math.round(minutes * 60),
        topics,
        difficultyMin: 2,
        difficultyMax: 5,
        rationale: `${shortName} is looking solid. Speed set on ${topicLabel} — 8 questions, timed.`,
        confidence: conf,
      };
    }
  }
}

function pickContest(
  perf: StudentPerformance,
  forced: ContestType | undefined,
  enabled: Partial<Record<ContestType, string[]>>
): ContestType {
  if (forced) return forced;

  // Prefer contest with the most under-practiced enabled topics (balanced growth)
  let best: ContestType | null = null;
  let bestScore = -1;
  for (const c of CONTEST_LIST) {
    const list = enabled[c.id] || [];
    if (!list.length) continue;
    const stats = perf.topics.filter((t) => t.contest === c.id);
    const by = new Map(stats.map((t) => [t.topic, t]));
    let need = 0;
    for (const topic of list) {
      need += needScore(by.get(topic));
    }
    // Slight preference for contests with any activity already
    const hasActivity = stats.some((t) => t.attempts > 0);
    const score = need + (hasActivity ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = c.id;
    }
  }
  return best || pickDefaultContest(enabled);
}

function pickDefaultContest(
  enabled: Partial<Record<ContestType, string[]>>
): ContestType {
  for (const c of CONTEST_LIST) {
    if ((enabled[c.id] || []).length) return c.id;
  }
  return "MATHEMATICS";
}

function confidenceFromSamples(
  focus: TopicStat[],
  totalAnswers: number
): "low" | "medium" | "high" {
  const att = focus.reduce((s, t) => s + t.attempts, 0);
  if (totalAnswers < 10 || att < 5) return "low";
  if (totalAnswers < 30 || att < 12) return "medium";
  return "high";
}

function unique(xs: string[]): string[] {
  return [...new Set(xs.filter(Boolean))];
}

export { recommendationToTrainQuery } from "@/lib/train-query";
