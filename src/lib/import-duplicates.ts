/**
 * Detect import drafts that already exist in the problem bank.
 *
 * Match tiers:
 *  1. source — same contest + year + meet + source problem number(s)
 *  2. prompt — same contest + normalized prompt fingerprint
 *
 * Source matches are treated as re-imports (skip creating a new row).
 * Prompt-only matches are flagged for review (still create a draft).
 */

export type BankProblemForDedupe = {
  id: string;
  status: string;
  promptMd: string;
  canonicalAnswer: string;
  topic: string;
  sourceProblemNumbers: string;
  sourceYear: number | null;
  sourceMeet: string;
};

export type DuplicateMatch = {
  problemId: string;
  status: string;
  reason: "source" | "prompt";
  sourceYear: number | null;
  sourceMeet: string;
  sourceProblemNumbers: string;
  topic: string;
  promptPreview: string;
};

export type DraftDuplicateResult = {
  isDuplicate: boolean;
  /** True for same-packet re-import — do not create another bank row. */
  skipCreate: boolean;
  matches: DuplicateMatch[];
};

export type IncomingDraft = {
  promptMd?: string;
  canonicalAnswer?: string;
  sourceNumbers?: string;
  topic?: string;
};

/** Collapse latex/whitespace so near-identical Grok wording still matches. */
export function normalizePromptForMatch(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/\$+/g, " ")
    .replace(/\\[a-z]+\*?/gi, " ")
    .replace(/[{}]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export function normalizeSourceNumbers(raw: string): string {
  return String(raw || "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

export function normalizeMeet(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function preview(s: string, n = 80): string {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

function toMatch(
  p: BankProblemForDedupe,
  reason: "source" | "prompt"
): DuplicateMatch {
  return {
    problemId: p.id,
    status: p.status,
    reason,
    sourceYear: p.sourceYear,
    sourceMeet: p.sourceMeet,
    sourceProblemNumbers: p.sourceProblemNumbers,
    topic: p.topic,
    promptPreview: preview(p.promptMd),
  };
}

/**
 * Index bank problems once, then score each draft.
 */
export function buildDuplicateIndex(bank: BankProblemForDedupe[]) {
  const bySource = new Map<string, BankProblemForDedupe[]>();
  const byPrompt = new Map<string, BankProblemForDedupe[]>();

  for (const p of bank) {
    if (String(p.status).toUpperCase() === "ARCHIVED") continue;

    const nums = normalizeSourceNumbers(p.sourceProblemNumbers);
    if (nums && p.sourceYear != null && p.sourceMeet) {
      const sk = `${p.sourceYear}|${normalizeMeet(p.sourceMeet)}|${nums}`;
      const list = bySource.get(sk) || [];
      list.push(p);
      bySource.set(sk, list);
    }

    const pk = normalizePromptForMatch(p.promptMd);
    if (pk.length >= 12) {
      const list = byPrompt.get(pk) || [];
      list.push(p);
      byPrompt.set(pk, list);
    }
  }

  return { bySource, byPrompt };
}

export function findDraftDuplicates(
  draft: IncomingDraft,
  opts: {
    sourceYear: number | null;
    sourceMeet: string;
    index: ReturnType<typeof buildDuplicateIndex>;
  }
): DraftDuplicateResult {
  const matches: DuplicateMatch[] = [];
  const seen = new Set<string>();

  const pushAll = (
    list: BankProblemForDedupe[] | undefined,
    reason: "source" | "prompt"
  ) => {
    if (!list) return;
    for (const p of list) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      matches.push(toMatch(p, reason));
    }
  };

  const nums = normalizeSourceNumbers(draft.sourceNumbers || "");
  if (nums && opts.sourceYear != null && opts.sourceMeet) {
    const sk = `${opts.sourceYear}|${normalizeMeet(opts.sourceMeet)}|${nums}`;
    pushAll(opts.index.bySource.get(sk), "source");
  }

  const pk = normalizePromptForMatch(draft.promptMd || "");
  if (pk.length >= 12) {
    pushAll(opts.index.byPrompt.get(pk), "prompt");
  }

  const hasSource = matches.some((m) => m.reason === "source");
  return {
    isDuplicate: matches.length > 0,
    skipCreate: hasSource,
    matches,
  };
}

export function summarizeDuplicateScan(results: DraftDuplicateResult[]): {
  skipped: number;
  flagged: number;
  uniqueMatches: number;
} {
  let skipped = 0;
  let flagged = 0;
  const ids = new Set<string>();
  for (const r of results) {
    if (r.skipCreate) skipped++;
    else if (r.isDuplicate) flagged++;
    for (const m of r.matches) ids.add(m.problemId);
  }
  return { skipped, flagged, uniqueMatches: ids.size };
}
