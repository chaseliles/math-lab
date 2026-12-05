import type { ContestType } from "@prisma/client";
import { CONTESTS } from "@/lib/contests";

/** Map free-form AI topic labels onto the contest's canonical topic list. */
export function normalizeTopic(
  contest: ContestType,
  raw: string | undefined | null
): string {
  const allowed = CONTESTS[contest].topics;
  const s = (raw || "").trim();
  if (!s) return defaultTopic(contest);

  // exact (case-insensitive)
  const exact = allowed.find((t) => t.toLowerCase() === s.toLowerCase());
  if (exact) return exact;

  const lower = s.toLowerCase();

  // keyword heuristics per contest
  if (contest === "MATHEMATICS") {
    if (/geometry|triangle|circle|polygon|congruent|similar|area|volume|angle/.test(lower))
      return "Geometry";
    if (/algebra\s*i\b|linear equation|slope|intercept|system of equations/.test(lower))
      return "Algebra I";
    if (/algebra\s*ii|quadratic|polynomial|logarithm|exponential|matrix|complex/.test(lower))
      return "Algebra II";
    if (/pre-?calc|trig|unit circle|polar|conic|sequence|series|vector/.test(lower))
      return "Pre-calculus";
    if (/calculus|derivative|integral|limit|differential/.test(lower))
      return "Calculus";
    if (/stat|probability|z-score|mean|median|standard deviation|normal distribution/.test(lower))
      return "Statistics";
    if (/director|misc|other|special/.test(lower)) return "Director's choice";
  }

  if (contest === "CALCULATOR") {
    if (/geom|triangle|circle|volume|area|right triangle/.test(lower)) return "Geometry";
    if (/stated|word|interest|rate|distance|mixture/.test(lower)) return "Stated";
    if (/numeric|compute|evaluate|calculate/.test(lower)) return "Numerical";
  }

  if (contest === "NUMBER_SENSE") {
    if (/percent|%/.test(lower)) return "Percents";
    if (/fraction|decimal/.test(lower)) return "Fractions & Decimals";
    if (/exponent|root|square|cube/.test(lower)) return "Exponents & Roots";
    if (/algebra/.test(lower)) return "Algebra shortcuts";
    if (/geometry/.test(lower)) return "Geometry shortcuts";
    if (/sequence|series/.test(lower)) return "Sequences";
    if (/number theory|prime|gcd|lcm|divisib/.test(lower)) return "Number theory";
    if (/arith|add|multiply|multiply|divide/.test(lower)) return "Arithmetic";
  }

  // partial include match against this contest's topic list
  const partial = allowed.find(
    (t) => lower.includes(t.toLowerCase()) || t.toLowerCase().includes(lower)
  );
  if (partial) return partial;

  // Keep the packet's own label (Science thirds, Accounting groups, custom worksheets).
  return keepTopicLabel(s) || defaultTopic(contest);
}

function keepTopicLabel(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, 80);
}

function defaultTopic(contest: ContestType): string {
  return CONTESTS[contest].topics[0] || "General";
}

export function sortDraftsByTopic<T extends { topic?: string }>(
  contest: ContestType,
  drafts: T[]
): T[] {
  const order = CONTESTS[contest].topics;
  return [...drafts].sort((a, b) => {
    const ta = normalizeTopic(contest, a.topic);
    const tb = normalizeTopic(contest, b.topic);
    const ia = order.indexOf(ta);
    const ib = order.indexOf(tb);
    const ra = ia === -1 ? 999 : ia;
    const rb = ib === -1 ? 999 : ib;
    if (ra !== rb) return ra - rb;
    return (a.topic || "").localeCompare(b.topic || "");
  });
}

export function groupByTopic<T extends { topic?: string }>(
  contest: ContestType,
  drafts: T[]
): { topic: string; items: T[] }[] {
  const sorted = sortDraftsByTopic(contest, drafts);
  const map = new Map<string, T[]>();
  for (const d of sorted) {
    const t = normalizeTopic(contest, d.topic);
    const list = map.get(t) || [];
    list.push({ ...d, topic: t });
    map.set(t, list);
  }
  const order = CONTESTS[contest].topics;
  const groups: { topic: string; items: T[] }[] = [];
  for (const t of order) {
    const items = map.get(t);
    if (items?.length) groups.push({ topic: t, items });
  }
  // any leftover topics
  for (const [t, items] of map) {
    if (!order.includes(t)) groups.push({ topic: t, items });
  }
  return groups;
}
