/**
 * Smart local search for library items (tips, videos, etc.).
 * Matches intent (e.g. "divisible by 7") without requiring exact phrase matches.
 */

/** Canonical searchable shape — `text` is body / description / URL blob. */
export type SearchableItem = {
  id: string;
  contest: string;
  topic: string;
  title: string;
  text: string;
};

/** @deprecated Prefer SearchableItem; kept for tip rows that still use bodyMd. */
export type SearchableShortcut = {
  id: string;
  contest: string;
  topic: string;
  title: string;
  bodyMd: string;
};

export type ScoredItem<T extends SearchableItem = SearchableItem> = T & {
  searchScore: number;
  matchReasons: string[];
};

/** @deprecated use ScoredItem */
export type ScoredShortcut<T extends SearchableShortcut> = T & {
  searchScore: number;
  matchReasons: string[];
};

function toSearchableItem(
  item: SearchableItem | SearchableShortcut
): SearchableItem {
  if ("text" in item && typeof item.text === "string") {
    return item as SearchableItem;
  }
  const s = item as SearchableShortcut;
  return {
    id: s.id,
    contest: s.contest,
    topic: s.topic,
    title: s.title,
    text: s.bodyMd,
  };
}

/** Stop words that rarely help match */
const STOP = new Set([
  "a",
  "an",
  "the",
  "of",
  "to",
  "for",
  "in",
  "on",
  "at",
  "by",
  "and",
  "or",
  "is",
  "are",
  "how",
  "what",
  "when",
  "with",
  "from",
  "that",
  "this",
  "into",
  "do",
  "does",
  "can",
  "i",
  "me",
  "my",
  "rule",
  "rules",
  "trick",
  "tricks",
  "tip",
  "tips",
  "shortcut",
  "shortcuts",
]);

/**
 * Expand query terms to related math vocabulary that appears on contest tips.
 * Keys are normalized lowercase stems/words.
 */
const SYNONYMS: Record<string, string[]> = {
  divisible: [
    "divisibility",
    "divides",
    "divisor",
    "divisible",
    "mod",
    "modulo",
    "remainder",
    "factor",
    "factors",
    "multiple",
  ],
  divisibility: [
    "divisible",
    "divides",
    "divisor",
    "mod",
    "remainder",
    "factor",
    "rules",
  ],
  divide: ["divisible", "divisibility", "division", "quotient", "remainder"],
  division: ["divide", "divisible", "divisibility", "quotient"],
  remainder: ["mod", "modulo", "residue", "divisible", "divisibility"],
  mod: ["modulo", "remainder", "divisible", "congruence"],
  modulo: ["mod", "remainder", "divisible"],
  factor: ["factors", "factorization", "divisible", "gcf", "lcm", "prime"],
  factors: ["factor", "divisible", "counting factors", "divisors"],
  percent: ["percentage", "%", "percents"],
  percentage: ["percent", "%"],
  square: ["squares", "squaring", "squared"],
  squares: ["square", "squaring"],
  cube: ["cubes", "cubing", "cubed"],
  root: ["sqrt", "square root", "radical"],
  sqrt: ["root", "square root"],
  multiply: ["multiplication", "product", "times", "foil"],
  multiplication: ["multiply", "product", "foil"],
  fraction: ["fractions", "decimal", "improper", "mixed"],
  decimal: ["fraction", "repeating", "terminating"],
  geometry: ["triangle", "circle", "polygon", "area", "perimeter"],
  triangle: ["geometry", "pythagorean", "heron"],
  pythagorean: ["triple", "triples", "right triangle", "hypotenuse"],
  log: ["logarithm", "logs", "ln", "exponent"],
  logarithm: ["log", "ln"],
  derivative: ["differentiate", "differentiation", "calculus"],
  integral: ["integrate", "integration", "antiderivative", "calculus"],
  combinatorics: ["combination", "permutation", "factorial"],
  combination: ["combinations", "choose", "binomial", "permutation"],
  permutation: ["permutations", "factorial", "arrangement"],
  quadratic: ["discriminant", "parabola", "roots", "vertex"],
  discriminant: ["quadratic", "delta", "roots"],
  exponent: ["exponents", "power", "powers", "log"],
  power: ["powers", "exponent", "exponents"],
  sequence: ["series", "arithmetic", "geometric", "triangular"],
  series: ["sequence", "sum", "arithmetic", "geometric"],
  gcf: ["gcd", "greatest common", "lcm", "factor"],
  lcm: ["least common", "gcf", "gcd", "multiple"],
  circle: ["pi", "circumference", "radius", "area", "arc"],
  temperature: ["celsius", "fahrenheit", "conversion"],
  celsius: ["fahrenheit", "temperature"],
  fahrenheit: ["celsius", "temperature"],
  foil: ["multiply", "two-digit", "binomial"],
  convert: ["conversion", "conversions", "change"],
  conversion: ["convert", "conversions"],
};

/** Light stem: drop common English suffixes for matching */
function stem(w: string): string {
  let s = w.toLowerCase();
  if (s.length <= 3) return s;
  const suffixes = ["ibility", "able", "ibility", "tion", "sion", "ness", "ment", "ing", "ers", "ies", "ied", "es", "ed", "ly", "er", "s"];
  // longer first
  const ordered = [...suffixes].sort((a, b) => b.length - a.length);
  for (const suf of ordered) {
    if (s.endsWith(suf) && s.length - suf.length >= 3) {
      s = s.slice(0, -suf.length);
      break;
    }
  }
  // divisible → divisibl → already handled? "divisible".endsWith("ible") not in list
  if (s.endsWith("ible") && s.length > 6) s = s.slice(0, -4); // divis
  if (s.endsWith("ibil") && s.length > 6) s = s.slice(0, -4);
  return s;
}

function stripLatex(s: string): string {
  return s
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$[^$]+\$/g, (m) =>
      m
        .replace(/\$/g, "")
        .replace(/\\[a-zA-Z]+/g, " ")
        .replace(/[{}]/g, " ")
    )
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[#*_`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function tokenize(q: string): string[] {
  const raw = stripLatex(q)
    .replace(/[^\w\s./%-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const t of raw) {
    if (STOP.has(t)) continue;
    if (t.length === 1 && !/\d/.test(t)) continue;
    out.push(t);
  }
  return out;
}

function expandToken(token: string): string[] {
  const set = new Set<string>([token, stem(token)]);
  const syn = SYNONYMS[token] || SYNONYMS[stem(token)];
  if (syn) {
    for (const s of syn) {
      set.add(s);
      set.add(stem(s));
    }
  }
  // also check if any synonym key stems to same
  const st = stem(token);
  for (const [k, vals] of Object.entries(SYNONYMS)) {
    if (stem(k) === st || k === token) {
      set.add(k);
      for (const v of vals) set.add(v);
    }
  }
  return Array.from(set).filter((x) => x.length >= 2 || /\d/.test(x));
}

function wordBoundaryScore(hay: string, term: string): number {
  if (!term) return 0;
  if (hay.includes(term)) {
    // whole word-ish
    const re = new RegExp(
      `(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`,
      "i"
    );
    if (re.test(hay)) return 3;
    return 1.5;
  }
  // stem prefix in any word
  const st = stem(term);
  if (st.length >= 4) {
    const words = hay.split(/[^a-z0-9]+/);
    for (const w of words) {
      if (w.startsWith(st) || stem(w) === st) return 2;
    }
  }
  return 0;
}

/**
 * Score how well an item matches the query. Higher is better.
 * Returns 0 if no meaningful match.
 */
export function scoreItemMatch(
  raw: SearchableItem | SearchableShortcut,
  query: string
): { score: number; reasons: string[] } {
  const item = toSearchableItem(raw);
  const q = query.trim();
  if (!q) return { score: 0, reasons: [] };

  const tokens = tokenize(q);
  if (!tokens.length) {
    const hay = stripLatex(
      `${item.title} ${item.topic} ${item.text} ${item.contest}`
    );
    if (hay.includes(stripLatex(q))) return { score: 5, reasons: ["phrase"] };
    return { score: 0, reasons: [] };
  }

  const titleHay = stripLatex(item.title);
  const topicHay = stripLatex(item.topic);
  const bodyHay = stripLatex(item.text);
  const allHay = `${titleHay} ${topicHay} ${bodyHay} ${item.contest.toLowerCase()}`;

  let score = 0;
  const reasons: string[] = [];

  // Full phrase
  const phrase = stripLatex(q);
  if (phrase.length >= 4 && allHay.includes(phrase)) {
    score += 8;
    reasons.push("exact phrase");
  }

  let strongHits = 0;
  for (const tok of tokens) {
    const expanded = expandToken(tok);
    let best = 0;
    let where = "";
    for (const term of expanded) {
      const tScore = wordBoundaryScore(titleHay, term);
      const pScore = wordBoundaryScore(topicHay, term) * 0.85;
      const bScore = wordBoundaryScore(bodyHay, term) * 0.7;
      const local = Math.max(tScore * 1.4, pScore, bScore);
      if (local > best) {
        best = local;
        where =
          tScore >= pScore && tScore >= bScore
            ? "title"
            : pScore >= bScore
              ? "topic"
              : "body";
      }
    }
    if (best > 0) {
      score += best;
      strongHits++;
      if (reasons.length < 4) {
        reasons.push(`${tok}→${where}`);
      }
    } else if (/^\d+$/.test(tok)) {
      // bare numbers alone are weak unless other hits
      if (allHay.includes(tok)) {
        score += 0.4;
      }
    }
  }

  // Need at least one real token hit (not only a lone digit)
  if (strongHits === 0) return { score: 0, reasons: [] };

  // Prefer multi-signal matches
  if (strongHits >= 2) score += 2;

  return { score, reasons };
}

/** Minimum score to show a card as a "smart" hit */
export const SMART_MATCH_THRESHOLD = 2.5;

export function smartSearchItems<T extends SearchableItem | SearchableShortcut>(
  items: T[],
  query: string,
  opts?: { threshold?: number }
): (T & { searchScore: number; matchReasons: string[] })[] {
  const threshold = opts?.threshold ?? SMART_MATCH_THRESHOLD;
  const q = query.trim();
  if (!q) {
    return items.map((i) => ({ ...i, searchScore: 0, matchReasons: [] }));
  }

  const scored: (T & { searchScore: number; matchReasons: string[] })[] = [];
  for (const item of items) {
    const { score, reasons } = scoreItemMatch(item, q);
    if (score >= threshold) {
      scored.push({ ...item, searchScore: score, matchReasons: reasons });
    }
  }
  scored.sort((a, b) => b.searchScore - a.searchScore);
  return scored;
}

/** @deprecated use smartSearchItems */
export const smartSearchShortcuts = smartSearchItems;

/** @deprecated use scoreItemMatch */
export const scoreShortcutMatch = scoreItemMatch;
