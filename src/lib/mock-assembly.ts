import type { AnswerType, ContestType, ProblemBankItem } from "@prisma/client";
import { contestPack } from "@/lib/contest-packs";

/** Lightweight problem shape used by assembly (bank rows or test fixtures). */
export type AssemblyProblem = Pick<
  ProblemBankItem,
  | "id"
  | "contest"
  | "topic"
  | "difficulty"
  | "answerType"
  | "stemGroupId"
  | "tagsJson"
>;

export type MockSectionId = string;

export type MockAssemblyMeta = {
  kind: "mock";
  contest: ContestType;
  targetCount: number;
  actualCount: number;
  partial: boolean;
  pendingStart: boolean;
  timeLimitSec: number;
  sections?: { id: MockSectionId; label: string; count: number }[];
  /** Difficulty medians per quartile (diagnostic) */
  difficultyQuartiles?: number[];
  /**
   * Why the mock is partial / bank diagnostics (for preflight copy).
   * Mocks are assembled dynamically from published bank items only.
   */
  bankHint?: string;
  bankPublished?: number;
  bankEligible?: number;
  bankDrafts?: number;
};

export type MockAssemblyResult = {
  problems: AssemblyProblem[];
  meta: MockAssemblyMeta;
};

/** Official Calc Applications totals (35 + 21 + 14 = 70) */
export const CALC_SECTIONS = [
  { id: "numerical" as const, label: "Numerical", count: 35, topics: ["numerical"] },
  { id: "stated" as const, label: "Stated", count: 21, topics: ["stated"] },
  { id: "geometry" as const, label: "Geometry", count: 14, topics: ["geometry"] },
];

/**
 * Real Calculator form cycles: Numerical → Stated → Geometry, then repeat.
 * 7 cycles × (5 N + 3 S + 2 G) = 35 + 21 + 14 = 70, getting harder each cycle.
 */
export const CALC_CYCLES = 7;
export const CALC_PER_CYCLE = {
  numerical: 5,
  stated: 3,
  geometry: 2,
} as const;

/** Rising difficulty preference per cycle (1-indexed cycle → band) */
const CALC_CYCLE_BANDS: { min: number; max: number }[] = [
  { min: 1, max: 2 },
  { min: 1, max: 2 },
  { min: 2, max: 3 },
  { min: 2, max: 3 },
  { min: 3, max: 4 },
  { min: 3, max: 4 },
  { min: 4, max: 5 },
];

export function normalizeTopicKey(topic: string): string {
  return String(topic || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchCalcSection(
  problem: AssemblyProblem
): "numerical" | "stated" | "geometry" | null {
  const topic = normalizeTopicKey(problem.topic);
  let tags: string[] = [];
  try {
    tags = JSON.parse(problem.tagsJson || "[]") as string[];
  } catch {
    tags = [];
  }
  const tagStr = tags.map((t) => normalizeTopicKey(String(t))).join(" ");
  const hay = `${topic} ${tagStr}`;

  if (
    /\bnumerical\b/.test(hay) ||
    /\bnumeric\b/.test(hay) ||
    topic === "n" ||
    topic.startsWith("numerical")
  ) {
    return "numerical";
  }
  if (/\bstated\b/.test(hay) || topic.startsWith("stated")) {
    return "stated";
  }
  if (/\bgeometry\b/.test(hay) || topic.startsWith("geometry")) {
    return "geometry";
  }
  return null;
}

function shuffleInPlace<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Difficulty 1 (easiest) → 5 (hardest).
 * Uses the problem's difficulty field, with tag overrides when present
 * (easy / medium / hard, band:early, difficulty:3, etc.).
 */
export function effectiveDifficulty(p: AssemblyProblem): number {
  let fromField = Number(p.difficulty);
  if (!Number.isFinite(fromField)) fromField = 3;
  fromField = Math.min(5, Math.max(1, Math.round(fromField)));

  let tags: string[] = [];
  try {
    tags = JSON.parse(p.tagsJson || "[]") as string[];
  } catch {
    tags = [];
  }
  const joined = tags.map((t) => String(t).toLowerCase()).join(" | ");

  // Explicit numeric tags win
  const numTag = joined.match(
    /\b(?:difficulty|diff|level)\s*[:=]?\s*([1-5])\b/
  );
  if (numTag) return Number(numTag[1]);

  if (
    /\b(very\s*easy|easiest|beginner|band\s*:\s*early|easy)\b/.test(joined)
  ) {
    return 1;
  }
  if (/\b(medium|moderate|band\s*:\s*mid)\b/.test(joined)) {
    return Math.min(Math.max(fromField, 2), 3);
  }
  if (/\b(very\s*hard|hardest|band\s*:\s*late|hard|challenging)\b/.test(joined)) {
    return Math.max(fromField, 4);
  }

  return fromField;
}

/** Final order: easiest → hardest; shuffle only within the same difficulty. */
export function sortEasyToHard(
  items: AssemblyProblem[],
  rng: () => number = Math.random
): AssemblyProblem[] {
  const buckets = new Map<number, AssemblyProblem[]>();
  for (const p of items) {
    const d = effectiveDifficulty(p);
    const list = buckets.get(d) || [];
    list.push(p);
    buckets.set(d, list);
  }
  const out: AssemblyProblem[] = [];
  for (const d of [...buckets.keys()].sort((a, b) => a - b)) {
    out.push(...shuffleInPlace(buckets.get(d)!, rng));
  }
  return out;
}

function pickPreferFresh(
  pool: AssemblyProblem[],
  count: number,
  recentIds: Set<string>,
  rng: () => number
): AssemblyProblem[] {
  if (count <= 0 || !pool.length) return [];
  const fresh = pool.filter((p) => !recentIds.has(p.id));
  const stale = pool.filter((p) => recentIds.has(p.id));
  shuffleInPlace(fresh, rng);
  shuffleInPlace(stale, rng);
  const ordered = [...fresh, ...stale];
  return ordered.slice(0, Math.min(count, ordered.length));
}

/**
 * Fill `count` slots preferring effective difficulty in [bandMin, bandMax],
 * falling back to adjacent difficulties, then anything remaining.
 * Returned slice is sorted easy → hard.
 */
export function fillDifficultyBand(
  available: AssemblyProblem[],
  count: number,
  bandMin: number,
  bandMax: number,
  recentIds: Set<string>,
  used: Set<string>,
  rng: () => number = Math.random
): AssemblyProblem[] {
  if (count <= 0) return [];
  const free = available.filter((p) => !used.has(p.id));
  const inBand = free.filter((p) => {
    const d = effectiveDifficulty(p);
    return d >= bandMin && d <= bandMax;
  });
  let picked = pickPreferFresh(inBand, count, recentIds, rng);

  if (picked.length < count) {
    const need = count - picked.length;
    const pickedIds = new Set(picked.map((p) => p.id));
    const near = free.filter((p) => {
      if (pickedIds.has(p.id)) return false;
      const d = effectiveDifficulty(p);
      return d >= bandMin - 1 && d <= bandMax + 1;
    });
    picked = [...picked, ...pickPreferFresh(near, need, recentIds, rng)];
  }

  if (picked.length < count) {
    const need = count - picked.length;
    const pickedIds = new Set(picked.map((p) => p.id));
    const rest = free.filter((p) => !pickedIds.has(p.id));
    picked = [...picked, ...pickPreferFresh(rest, need, recentIds, rng)];
  }

  for (const p of picked) used.add(p.id);
  return sortEasyToHard(picked, rng);
}

/** Split count into 4 rising difficulty bands (as even as possible). */
export function bandCounts(total: number): number[] {
  if (total <= 0) return [0, 0, 0, 0];
  const base = Math.floor(total / 4);
  const rem = total % 4;
  return [0, 1, 2, 3].map((i) => base + (i < rem ? 1 : 0));
}

/**
 * Select and order problems so the form starts easy and gets harder.
 * Uses each item's difficulty field (and difficulty tags when present).
 */
export function assembleWithDifficultyRamp(
  bank: AssemblyProblem[],
  targetCount: number,
  recentIds: Set<string> = new Set(),
  opts: {
    /** Soft prefer MC when available */
    preferMc?: boolean;
    /** Hard rule: only MULTIPLE_CHOICE (Mathematics) */
    requireMc?: boolean;
    rng?: () => number;
  } = {}
): AssemblyProblem[] {
  const rng = opts.rng ?? Math.random;
  let pool = [...bank];
  if (opts.requireMc) {
    // Mathematics is always multiple choice
    pool = pool.filter(
      (p) => p.answerType === ("MULTIPLE_CHOICE" as AnswerType)
    );
  } else if (opts.preferMc) {
    const mc = pool.filter(
      (p) => p.answerType === ("MULTIPLE_CHOICE" as AnswerType)
    );
    if (mc.length >= Math.min(targetCount, pool.length) * 0.5) {
      pool = [...mc, ...pool.filter((p) => p.answerType !== "MULTIPLE_CHOICE")];
    }
  }

  const n = Math.min(targetCount, pool.length);
  if (n <= 0) return [];

  // Walk positions 0..n-1 with ideal difficulty ramping 1 → 5
  const used = new Set<string>();
  const selected: AssemblyProblem[] = [];

  for (let i = 0; i < n; i++) {
    const ideal = n === 1 ? 2 : 1 + (i / (n - 1)) * 4;
    const free = pool.filter((p) => !used.has(p.id));
    if (!free.length) break;

    free.sort((a, b) => {
      const da = Math.abs(effectiveDifficulty(a) - ideal);
      const db = Math.abs(effectiveDifficulty(b) - ideal);
      if (da !== db) return da - db;
      // Prefer fresh over recently seen
      const fa = recentIds.has(a.id) ? 1 : 0;
      const fb = recentIds.has(b.id) ? 1 : 0;
      if (fa !== fb) return fa - fb;
      // Prefer lower difficulty early, higher late (second key)
      if (i < n / 2) {
        const dd = effectiveDifficulty(a) - effectiveDifficulty(b);
        if (dd !== 0) return dd;
      } else {
        const dd = effectiveDifficulty(b) - effectiveDifficulty(a);
        if (dd !== 0) return dd;
      }
      return rng() - 0.5;
    });

    const pick = free[0];
    used.add(pick.id);
    selected.push(pick);
  }

  // Hard guarantee: final order is easy → hard (shuffle only within same difficulty)
  // Contiguize shared stems first, then re-sort so the form still ramps.
  return sortEasyToHard(contiguizeStemGroups(selected), rng);
}

/** Move items that share a non-empty stemGroupId next to each other (first occurrence order). */
export function contiguizeStemGroups(
  ordered: AssemblyProblem[]
): AssemblyProblem[] {
  const groups = new Map<string, AssemblyProblem[]>();
  const firstIndex = new Map<string, number>();
  const standalone: { index: number; p: AssemblyProblem }[] = [];

  ordered.forEach((p, i) => {
    const g = (p.stemGroupId || "").trim();
    if (!g) {
      standalone.push({ index: i, p });
      return;
    }
    if (!groups.has(g)) {
      groups.set(g, []);
      firstIndex.set(g, i);
    }
    groups.get(g)!.push(p);
  });

  // Build timeline of placement points
  type Slot =
    | { kind: "single"; index: number; p: AssemblyProblem }
    | { kind: "group"; index: number; g: string };
  const slots: Slot[] = [];
  for (const s of standalone) {
    slots.push({ kind: "single", index: s.index, p: s.p });
  }
  for (const [g, idx] of firstIndex) {
    slots.push({ kind: "group", index: idx, g });
  }
  slots.sort((a, b) => a.index - b.index);

  const out: AssemblyProblem[] = [];
  const placedGroups = new Set<string>();
  for (const s of slots) {
    if (s.kind === "single") out.push(s.p);
    else if (!placedGroups.has(s.g)) {
      placedGroups.add(s.g);
      out.push(...(groups.get(s.g) || []));
    }
  }
  return out;
}

/**
 * Pick `count` items preferring difficulty band, then fresh, then any remaining.
 * Does not re-use IDs already in `used`.
 */
function pickFromBucket(
  pool: AssemblyProblem[],
  count: number,
  band: { min: number; max: number },
  recentIds: Set<string>,
  used: Set<string>,
  rng: () => number
): AssemblyProblem[] {
  if (count <= 0) return [];
  const free = pool.filter((p) => !used.has(p.id));
  if (!free.length) return [];

  const inBand = free.filter((p) => {
    const d = effectiveDifficulty(p);
    return d >= band.min && d <= band.max;
  });
  let picked = pickPreferFresh(inBand, count, recentIds, rng);

  if (picked.length < count) {
    const need = count - picked.length;
    const pickedIds = new Set(picked.map((p) => p.id));
    const near = free.filter((p) => {
      if (pickedIds.has(p.id)) return false;
      const d = effectiveDifficulty(p);
      return d >= band.min - 1 && d <= band.max + 1;
    });
    // Prefer the lower end of the band when falling back (early cycles stay easier)
    near.sort(
      (a, b) =>
        effectiveDifficulty(a) - effectiveDifficulty(b) || a.id.localeCompare(b.id)
    );
    picked = [...picked, ...pickPreferFresh(near, need, recentIds, rng)];
  }

  if (picked.length < count) {
    const need = count - picked.length;
    const pickedIds = new Set(picked.map((p) => p.id));
    const rest = free.filter((p) => !pickedIds.has(p.id));
    rest.sort(
      (a, b) =>
        effectiveDifficulty(a) - effectiveDifficulty(b) || a.id.localeCompare(b.id)
    );
    picked = [...picked, ...pickPreferFresh(rest, need, recentIds, rng)];
  }

  // Within a cycle block, easier → harder
  picked = sortEasyToHard(picked, rng);
  for (const p of picked) used.add(p.id);
  return picked;
}

/**
 * Calculator Applications form:
 *   Numerical → Stated → Geometry, then repeat (7 cycles).
 * Each cycle: 5 raw calc + 3 word problems + 2 geometry = 10.
 * Difficulty rises across cycles. Totals: 35 / 21 / 14.
 */
export function assembleSectionMock(
  bank: AssemblyProblem[],
  quotas: { id: string; label: string; count: number; topics: string[] }[],
  recentIds: Set<string> = new Set(),
  rng: () => number = Math.random,
  requireMc = false
): { problems: AssemblyProblem[]; sections: NonNullable<MockAssemblyMeta["sections"]> } {
  const used = new Set<string>();
  const problems: AssemblyProblem[] = [];
  const sections: NonNullable<MockAssemblyMeta["sections"]> = [];
  const pool0 = requireMc
    ? bank.filter((p) => p.answerType === ("MULTIPLE_CHOICE" as AnswerType))
    : bank;

  for (const q of quotas) {
    const want = new Set(q.topics.map((t) => t.toLowerCase()));
    const bucket = pool0.filter(
      (p) => !used.has(p.id) && want.has(String(p.topic || "").toLowerCase())
    );
    const picked = assembleWithDifficultyRamp(bucket, q.count, recentIds, {
      requireMc,
      rng,
    }).filter((p) => !used.has(p.id));
    for (const p of picked) used.add(p.id);
    if (picked.length) {
      sections.push({ id: q.id, label: q.label, count: picked.length });
      problems.push(...picked);
    }
  }

  return { problems, sections };
}

export function assembleCalculatorMock(
  bank: AssemblyProblem[],
  recentIds: Set<string> = new Set(),
  rng: () => number = Math.random
): { problems: AssemblyProblem[]; sections: MockAssemblyMeta["sections"] } {
  const buckets: Record<
    "numerical" | "stated" | "geometry" | "other",
    AssemblyProblem[]
  > = {
    numerical: [],
    stated: [],
    geometry: [],
    other: [],
  };

  for (const p of bank) {
    const sec = matchCalcSection(p);
    if (sec) buckets[sec].push(p);
    else buckets.other.push(p);
  }

  const used = new Set<string>();
  const problems: AssemblyProblem[] = [];
  const sections: NonNullable<MockAssemblyMeta["sections"]> = [];

  const typeOrder = [
    {
      id: "numerical" as const,
      label: "Numerical",
      shortLabel: "Numerical (raw calculations)",
      perCycle: CALC_PER_CYCLE.numerical,
    },
    {
      id: "stated" as const,
      label: "Stated",
      shortLabel: "Stated (word problems)",
      perCycle: CALC_PER_CYCLE.stated,
    },
    {
      id: "geometry" as const,
      label: "Geometry",
      shortLabel: "Geometry",
      perCycle: CALC_PER_CYCLE.geometry,
    },
  ];

  for (let c = 0; c < CALC_CYCLES; c++) {
    const band = CALC_CYCLE_BANDS[c] ?? { min: 3, max: 5 };

    for (const t of typeOrder) {
      let picked = pickFromBucket(
        buckets[t.id],
        t.perCycle,
        band,
        recentIds,
        used,
        rng
      );

      // Fall back to other / any remaining types so partial banks still fill
      if (picked.length < t.perCycle) {
        const need = t.perCycle - picked.length;
        const fallback = [
          ...buckets.other,
          ...buckets.numerical,
          ...buckets.stated,
          ...buckets.geometry,
        ];
        const extra = pickFromBucket(
          fallback,
          need,
          band,
          recentIds,
          used,
          rng
        );
        picked = [...picked, ...extra];
      }

      if (picked.length) {
        sections.push({
          id: t.id,
          label: t.shortLabel,
          count: picked.length,
        });
        problems.push(...picked);
      }
    }
  }

  return { problems, sections };
}

function quartileMedians(problems: AssemblyProblem[]): number[] {
  if (!problems.length) return [];
  const n = problems.length;
  const out: number[] = [];
  for (let q = 0; q < 4; q++) {
    const start = Math.floor((q * n) / 4);
    const end = Math.floor(((q + 1) * n) / 4);
    const slice = problems.slice(start, end);
    if (!slice.length) {
      out.push(0);
      continue;
    }
    const diffs = slice
      .map((p) => effectiveDifficulty(p))
      .sort((a, b) => a - b);
    out.push(diffs[Math.floor(diffs.length / 2)] ?? 0);
  }
  return out;
}

export function assembleMockTest(opts: {
  contest: ContestType;
  bank: AssemblyProblem[];
  targetCount: number;
  timeLimitSec: number;
  recentProblemIds?: string[];
  rng?: () => number;
  /** Optional draft count (same contest) for preflight messaging */
  draftCount?: number;
}): MockAssemblyResult {
  const recentIds = new Set(opts.recentProblemIds || []);
  const rng = opts.rng ?? Math.random;
  const pack = contestPack(opts.contest);
  const requireMc = pack.mock.requireMc === true || pack.mock.kind === "mc-only";

  let problems: AssemblyProblem[];
  let sections: MockAssemblyMeta["sections"] | undefined;
  let eligiblePool = opts.bank;

  if (pack.mock.kind === "calc-cycles") {
    const r = assembleCalculatorMock(opts.bank, recentIds, rng);
    problems = r.problems;
    sections = r.sections;
    if (problems.length > opts.targetCount) {
      problems = problems.slice(0, opts.targetCount);
    }
  } else if (pack.mock.kind === "sections" && pack.mock.sections?.length) {
    const r = assembleSectionMock(opts.bank, pack.mock.sections, recentIds, rng, requireMc);
    problems = r.problems;
    sections = r.sections;
    eligiblePool = requireMc
      ? opts.bank.filter((p) => p.answerType === ("MULTIPLE_CHOICE" as AnswerType))
      : opts.bank;
  } else {
    if (requireMc) {
      eligiblePool = opts.bank.filter(
        (p) => p.answerType === ("MULTIPLE_CHOICE" as AnswerType)
      );
    }
    problems = assembleWithDifficultyRamp(
      opts.bank,
      opts.targetCount,
      recentIds,
      {
        requireMc,
        rng,
      }
    );
  }

  const actualCount = problems.length;
  const partial = actualCount < opts.targetCount;
  const drafts = opts.draftCount ?? 0;
  const published = opts.bank.length;
  const eligible = eligiblePool.length;

  let bankHint: string | undefined;
  if (partial) {
    if (requireMc) {
      const otherPub = published - eligible;
      bankHint = `Full ${pack.name} mock needs ${opts.targetCount} published multiple-choice (A–E) problems. Eligible now: ${eligible}.`;
      if (otherPub > 0) {
        bankHint += ` ${otherPub} other published ${pack.shortName} item(s) are not MC and are skipped.`;
      }
      if (drafts > 0) {
        bankHint += ` ${drafts} draft(s) are not used until published in Content Studio.`;
      }
    } else {
      bankHint = `Full mock needs ${opts.targetCount} published problems; bank has ${actualCount} available for this form.`;
      if (drafts > 0) {
        bankHint += ` ${drafts} draft(s) wait until published.`;
      }
    }
  }

  const meta: MockAssemblyMeta = {
    kind: "mock",
    contest: opts.contest,
    targetCount: opts.targetCount,
    actualCount,
    partial,
    pendingStart: true,
    timeLimitSec: opts.timeLimitSec,
    sections,
    difficultyQuartiles: quartileMedians(problems),
    bankHint,
    bankPublished: published,
    bankEligible: eligible,
    bankDrafts: drafts || undefined,
  };

  return { problems, meta };
}

/** Count published bank readiness for hub UI */
export function mockReadiness(
  contest: ContestType,
  bank: AssemblyProblem[],
  targetCount: number
): {
  available: number;
  target: number;
  ready: boolean;
  calcSections?: { id: string; label: string; available: number; target: number }[];
} {
  const pack = contestPack(contest);
  if (pack.mock.kind === "sections" && pack.mock.sections?.length) {
    const requireMc = pack.mock.requireMc === true;
    const calcSections = pack.mock.sections.map((s) => {
      const want = new Set(s.topics.map((t) => t.toLowerCase()));
      const available = bank.filter((p) => {
        if (!want.has(String(p.topic || "").toLowerCase())) return false;
        if (requireMc && p.answerType !== ("MULTIPLE_CHOICE" as AnswerType))
          return false;
        return true;
      }).length;
      return {
        id: s.id,
        label: s.label,
        available,
        target: s.count,
      };
    });
    const target = pack.mock.sections.reduce((n, s) => n + s.count, 0);
    return {
      available: calcSections.reduce((n, s) => n + Math.min(s.available, s.target), 0),
      target,
      ready: calcSections.every((s) => s.available >= s.target),
      calcSections,
    };
  }
  if (pack.mock.requireMc === true || pack.mock.kind === "mc-only") {
    // Math mocks only draw MULTIPLE_CHOICE items
    const mc = bank.filter(
      (p) => p.answerType === ("MULTIPLE_CHOICE" as AnswerType)
    ).length;
    return {
      available: mc,
      target: targetCount,
      ready: mc >= targetCount,
    };
  }
  if (pack.mock.kind !== "calc-cycles") {
    return {
      available: bank.length,
      target: targetCount,
      ready: bank.length >= targetCount,
    };
  }
  const counts = { numerical: 0, stated: 0, geometry: 0 };
  for (const p of bank) {
    const s = matchCalcSection(p);
    if (s) counts[s]++;
  }
  const calcSections = CALC_SECTIONS.map((s) => ({
    id: s.id,
    label: s.label,
    available: counts[s.id],
    target: s.count,
  }));
  return {
    available: bank.length,
    target: targetCount,
    ready: CALC_SECTIONS.every((s) => counts[s.id] >= s.count),
    calcSections,
  };
}
