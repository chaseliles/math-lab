import type { ContestType } from "@prisma/client";
import { PACKS } from "@/lib/contest-packs";

export type ScoringRules = {
  correctPoints: number;
  wrongPoints: number;
  /** Points applied to blanks/skips (often negative for NS) */
  skipPoints: number;
  /** If true, skips only count through the last answered problem (Number Sense style) */
  skipThroughLastAttempted: boolean;
  timeLimitSec: number;
  problemCount: number;
  /** Relative numeric tolerance for calculator-style answers */
  numberTolerance?: number;
  /** 1-based official item numbers. Overrides correctPoints inside the range. */
  pointsByRange?: { from: number; to: number; correctPoints: number }[];
};

function correctPointsFor(rules: ScoringRules, position: number): number {
  if (rules.pointsByRange?.length) {
    const n = position + 1;
    for (const band of rules.pointsByRange) {
      if (n >= band.from && n <= band.to) return band.correctPoints;
    }
  }
  return rules.correctPoints;
}

export type AnswerOutcome = {
  position: number;
  answered: boolean;
  isCorrect: boolean | null;
};

export type ScoreBreakdown = {
  totalScore: number;
  maxPossible: number;
  correctCount: number;
  wrongCount: number;
  skipCount: number;
  attemptedCount: number;
  perProblem: { position: number; points: number; kind: "correct" | "wrong" | "skip" | "blank" }[];
  rules: ScoringRules;
};

export const DEFAULT_RULES: Record<ContestType, ScoringRules> = Object.fromEntries(
  Object.values(PACKS).map((p) => [p.id, { ...p.scoring }])
) as Record<ContestType, ScoringRules>;

export function parseRulesJson(json: string | null | undefined, contest: ContestType): ScoringRules {
  const base = { ...DEFAULT_RULES[contest] };
  if (!json) return base;
  try {
    const parsed = JSON.parse(json) as Partial<ScoringRules>;
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

/**
 * Score a contest-style answer sheet.
 * outcomes should be ordered by position (0-based or 1-based — only order matters).
 */
export function scoreContest(
  outcomes: AnswerOutcome[],
  rules: ScoringRules
): ScoreBreakdown {
  const ordered = [...outcomes].sort((a, b) => a.position - b.position);
  let lastAttemptedIdx = -1;
  for (let i = 0; i < ordered.length; i++) {
    if (ordered[i].answered) lastAttemptedIdx = i;
  }

  const perProblem: ScoreBreakdown["perProblem"] = [];
  let totalScore = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let skipCount = 0;
  let attemptedCount = 0;

  for (let i = 0; i < ordered.length; i++) {
    const o = ordered[i];
    if (!o.answered) {
      const countsAsSkip =
        rules.skipThroughLastAttempted
          ? lastAttemptedIdx >= 0 && i < lastAttemptedIdx
          : true;
      // After last attempt in NS: blanks free; wrong/skip only up to last
      // Unanswered past last attempted: blank (0)
      // Unanswered before last: skip penalty
      // If never attempted anything: all blank 0
      if (rules.skipThroughLastAttempted) {
        if (lastAttemptedIdx < 0) {
          perProblem.push({ position: o.position, points: 0, kind: "blank" });
        } else if (i < lastAttemptedIdx) {
          const pts = rules.skipPoints;
          totalScore += pts;
          skipCount++;
          perProblem.push({ position: o.position, points: pts, kind: "skip" });
        } else if (i === lastAttemptedIdx) {
          // shouldn't happen if unanswered
          perProblem.push({ position: o.position, points: 0, kind: "blank" });
        } else {
          perProblem.push({ position: o.position, points: 0, kind: "blank" });
        }
      } else if (countsAsSkip && rules.skipPoints !== 0) {
        const pts = rules.skipPoints;
        totalScore += pts;
        skipCount++;
        perProblem.push({ position: o.position, points: pts, kind: "skip" });
      } else {
        perProblem.push({ position: o.position, points: 0, kind: "blank" });
      }
      continue;
    }

    attemptedCount++;
    if (o.isCorrect) {
      const pts = correctPointsFor(rules, o.position);
      totalScore += pts;
      correctCount++;
      perProblem.push({
        position: o.position,
        points: pts,
        kind: "correct",
      });
    } else {
      totalScore += rules.wrongPoints;
      wrongCount++;
      perProblem.push({
        position: o.position,
        points: rules.wrongPoints,
        kind: "wrong",
      });
    }
  }

  const maxPossible = ordered.reduce(
    (sum, o) => sum + correctPointsFor(rules, o.position),
    0
  );

  return {
    totalScore,
    maxPossible,
    correctCount,
    wrongCount,
    skipCount,
    attemptedCount,
    perProblem,
    rules,
  };
}

export function checkNumberAnswer(
  student: string,
  canonical: string,
  tolerance = 0.01,
  relative = false
): boolean {
  const a = Number(String(student).replace(/[^0-9eE+.\-]/g, ""));
  const b = Number(String(canonical).replace(/[^0-9eE+.\-]/g, ""));
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  if (relative && b !== 0) return Math.abs(a - b) / Math.abs(b) <= tolerance;
  return Math.abs(a - b) <= tolerance;
}

export function checkMcAnswer(student: string, canonical: string): boolean {
  return student.trim().toUpperCase() === canonical.trim().toUpperCase();
}

export function checkTextAnswer(student: string, canonical: string): boolean {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/,/g, "");
  return norm(student) === norm(canonical);
}
