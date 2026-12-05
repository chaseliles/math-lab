import type { AnswerType, ContestType } from "@prisma/client";
import { checkMcAnswer, checkNumberAnswer, checkTextAnswer } from "@/lib/scoring";

export type GradeResult = {
  correct: boolean;
  reason: string;
  source: "local" | "math-engine";
};

function normalizeExpr(raw: string): string {
  let s = String(raw).trim();
  if (s.startsWith("$$") && s.endsWith("$$")) s = s.slice(2, -2).trim();
  else if (s.startsWith("$") && s.endsWith("$")) s = s.slice(1, -1).trim();
  // LaTeX fractions → a/b (before stripping braces)
  s = s.replace(/\\dfrac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/gi, "($1)/($2)");
  s = s.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/gi, "($1)/($2)");
  // Mixed number: 1\frac{1}{3} or 1(1)/(3) after frac rewrite → improper later via numeric
  s = s
    .replace(/\\[a-zA-Z]+/g, "") // drop leftover TeX commands
    .replace(/[{}]/g, "")
    .replace(/\s+/g, "")
    .toLowerCase()
    .replace(/\*\*/g, "^")
    .replace(/\*/g, "");
  // Collapse (n)/(d) → n/d for simple integer fractions
  s = s.replace(/\(([+-]?\d+)\)\/\(([+-]?\d+)\)/g, "$1/$2");
  return s;
}

/**
 * Split a canonical that lists alternatives, e.g.
 * "\\frac{4}{3}, 1\\frac{1}{3}" or "4/3 or 1 1/3".
 * Does not split on commas inside braces.
 */
export function splitAnswerAlternatives(canonical: string): string[] {
  const raw = String(canonical || "").trim();
  if (!raw) return [];

  // First split on " or " / " OR " (outside braces is rare; whole-string is fine)
  const orChunks = raw.split(/\s+or\s+/i);
  const parts: string[] = [];

  for (const chunk of orChunks) {
    let buf = "";
    let depth = 0;
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];
      if (ch === "{") depth++;
      if (ch === "}") depth = Math.max(0, depth - 1);
      if (depth === 0 && (ch === "," || ch === ";")) {
        if (buf.trim()) parts.push(buf.trim());
        buf = "";
        continue;
      }
      buf += ch;
    }
    if (buf.trim()) parts.push(buf.trim());
  }

  return parts.length ? parts : [raw];
}

/** Best-effort numeric value for simple fraction / mixed / decimal expressions. */
export function evalSimpleNumericExpr(raw: string): number | null {
  let s = String(raw).trim();
  if (!s) return null;
  if (s.startsWith("$$") && s.endsWith("$$")) s = s.slice(2, -2).trim();
  else if (s.startsWith("$") && s.endsWith("$")) s = s.slice(1, -1).trim();

  // Mixed: 1\frac{1}{3} or 1 1/3 or 1\frac13
  const mixedTex = s.match(
    /^([+-]?\d+)\s*\\(?:d?frac)\s*\{([+-]?\d+)\}\s*\{([+-]?\d+)\}$/i
  );
  if (mixedTex) {
    const whole = Number(mixedTex[1]);
    const n = Number(mixedTex[2]);
    const d = Number(mixedTex[3]);
    if (d && !Number.isNaN(whole) && !Number.isNaN(n)) {
      return whole + (whole < 0 ? -1 : 1) * (n / d);
    }
  }
  const mixedPlain = s.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedPlain) {
    const whole = Number(mixedPlain[1]);
    const n = Number(mixedPlain[2]);
    const d = Number(mixedPlain[3]);
    if (d && !Number.isNaN(whole) && !Number.isNaN(n)) {
      return whole + (whole < 0 ? -1 : 1) * (n / d);
    }
  }

  // \frac{a}{b}
  const texFrac = s.match(
    /^\\(?:d?frac)\s*\{([+-]?\d+)\}\s*\{([+-]?\d+)\}$/i
  );
  if (texFrac) {
    const n = Number(texFrac[1]);
    const d = Number(texFrac[2]);
    if (d && !Number.isNaN(n)) return n / d;
  }

  // a/b
  const plainFrac = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (plainFrac) {
    const n = Number(plainFrac[1]);
    const d = Number(plainFrac[2]);
    if (d && !Number.isNaN(n)) return n / d;
  }

  // decimal / int
  if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);

  // After normalizeExpr-style cleanup
  const norm = normalizeExpr(s);
  const nf = norm.match(/^([+-]?\d+)\/([+-]?\d+)$/);
  if (nf) {
    const n = Number(nf[1]);
    const d = Number(nf[2]);
    if (d && !Number.isNaN(n)) return n / d;
  }
  if (/^[+-]?\d+(\.\d+)?$/.test(norm)) return Number(norm);

  return null;
}

/** True when student expression matches any canonical alternative. */
export function expressionsEquivalentLocal(
  student: string,
  canonical: string
): { ok: boolean; reason: string } {
  const alts = splitAnswerAlternatives(canonical);
  const studentNorm = normalizeExpr(student);
  const studentNum = evalSimpleNumericExpr(student);

  for (const alt of alts) {
    if (normalizeExpr(alt) === studentNorm && studentNorm.length > 0) {
      return { ok: true, reason: "normalized match" };
    }
    const fracEq = tryFractionEqual(
      normalizeExpr(student),
      normalizeExpr(alt)
    );
    if (fracEq === true) {
      return { ok: true, reason: "fraction equal" };
    }
    const altNum = evalSimpleNumericExpr(alt);
    if (
      studentNum != null &&
      altNum != null &&
      Math.abs(studentNum - altNum) < 1e-9
    ) {
      return { ok: true, reason: "numeric equivalent" };
    }
  }

  // Direct frac compare against full canonical string (legacy)
  const fracEq = tryFractionEqual(student, canonical);
  if (fracEq === true) return { ok: true, reason: "fraction equal" };

  if (probeAlgebraEquivalent(student, canonical)) {
    return { ok: true, reason: "algebra equivalent" };
  }

  return { ok: false, reason: "expression mismatch" };
}

/** Evaluate both sides at a few substitutions (x+x vs 2x). */
function probeAlgebraEquivalent(student: string, canonical: string): boolean {
  const alts = splitAnswerAlternatives(canonical);
  return alts.some((alt) => expressionsProbeEqual(student, alt));
}

function expressionsProbeEqual(a: string, b: string): boolean {
  const vars = [
    ...new Set(
      `${normalizeExpr(a)}${normalizeExpr(b)}`.match(/[a-z]/g) || []
    ),
  ];
  const maps: Record<string, number>[] =
    vars.length === 0
      ? [{}]
      : [
          Object.fromEntries(vars.map((v, i) => [v, i + 2])),
          Object.fromEntries(vars.map((v, i) => [v, (i + 1) * 1.5 + 0.25])),
          Object.fromEntries(vars.map((v, i) => [v, -(i + 2)])),
        ];
  for (const map of maps) {
    const ea = evalMappedExpr(a, map);
    const eb = evalMappedExpr(b, map);
    if (ea == null || eb == null) return false;
    if (!Number.isFinite(ea) || !Number.isFinite(eb)) return false;
    if (Math.abs(ea - eb) > 1e-6) return false;
  }
  return true;
}

function evalMappedExpr(
  raw: string,
  map: Record<string, number>
): number | null {
  let s = normalizeExpr(raw);
  if (!s) return null;
  s = s.replace(/\^/g, "**");
  for (const [k, v] of Object.entries(map)) {
    s = s.replace(new RegExp(`\\b${k}\\b`, "g"), `(${v})`);
  }
  if (!/^[\d+\-*/().\s*]+$/.test(s)) return null;
  try {
    const n = Function(`"use strict"; return (${s});`)();
    return typeof n === "number" && Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** Parse a student/canonical numeric string without gluing unrelated digits. */
export function parseNumericToken(raw: string): number | null {
  const s = String(raw).trim();
  if (!s) return null;
  // Pure number
  if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
  // Leading number only (e.g. "110 feet")
  const m = s.match(/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?/);
  if (m && !/[–—-]/.test(s.slice(m[0].length, m[0].length + 1))) {
    // allow unit after number
    return Number(m[0]);
  }
  // Single number somewhere if no range dashes
  if (!/[–—]/.test(s) && !/\d\s*-\s*\d/.test(s)) {
    const any = s.match(/[+-]?\d+(\.\d+)?([eE][+-]?\d+)?/);
    if (any) return Number(any[0]);
  }
  return null;
}

/** Detect min-max range canons like "31993-35359" (bad for Number Sense). */
export function parseNumericRange(
  raw: string
): { min: number; max: number } | null {
  const s = String(raw).trim();
  const m = s.match(
    /^([+-]?\d+(?:\.\d+)?)\s*[-–—]\s*([+-]?\d+(?:\.\d+)?)$/
  );
  if (!m) return null;
  const min = Number(m[1]);
  const max = Number(m[2]);
  if (Number.isNaN(min) || Number.isNaN(max)) return null;
  return { min: Math.min(min, max), max: Math.max(min, max) };
}

/**
 * Prefer exact/approx value from solution text when canon was stored as a range.
 * Takes the *last* sensible approx/equals number (not intermediate like 33 in 33⅓).
 */
export function extractExactFromSolution(solutionMd?: string): number | null {
  if (!solutionMd) return null;

  // Explicit exact sum
  const exactSum = solutionMd.match(/Exact\s+sum\s+([+-]?\d+(?:\.\d+)?)/i);
  if (exactSum) return Number(exactSum[1]);

  // All \approx / ≈ N that are not immediately followed by \frac (avoids 33 from 33\frac{1}{3})
  const approxRe =
    /(?:\\approx|≈|~)\s*([+-]?\d+(?:\.\d+)?)(?!\s*\\frac)/gi;
  const approxHits = [...solutionMd.matchAll(approxRe)];
  if (approxHits.length) {
    return Number(approxHits[approxHits.length - 1][1]);
  }

  // Trailing "= 4630." at end of solution
  const endEq = solutionMd.match(/=\s*([+-]?\d+(?:\.\d+)?)\s*\.?\s*$/m);
  if (endEq) return Number(endEq[1]);

  // Last integer that looks like a final answer (prefer larger / later)
  const trailing = solutionMd.match(
    /([+-]?\d{2,}(?:\.\d+)?)\s*\.?\s*$/
  );
  if (trailing) return Number(trailing[1]);

  return null;
}

/**
 * Prepare solution markdown for student display:
 * - Strip Number Sense "within X%" range notes
 * - Ensure TeX is delimited so MathText / KaTeX always renders it
 */
export function prepareSolutionMd(
  solutionMd: string | undefined | null,
  contest?: ContestType | string | null
): string {
  let s = String(solutionMd || "").trim();
  if (!s) return "";

  if (contest === "NUMBER_SENSE") {
    s = s
      .replace(/;\s*any integer in \[[^\]]+\]\s*(\(within [^)]+\))?/gi, "")
      .replace(/\s*\(within\s+[^)]+\)/gi, "")
      .replace(/any integer in \[[^\]]+\]/gi, "")
      .trim();
    s = s.replace(
      /\bExact\s+sum\s+([+-]?\d+(?:\.\d+)?)/i,
      (_m, n) => `Exact sum $${n}$`
    );
  }

  // Collapse over-escaped TeX from some importers
  s = s.replace(/\\\\([a-zA-Z])/g, "\\$1");

  // Whole-string equation without delimiters → wrap
  if (
    !/\$/.test(s) &&
    !/\\\(|\\\[/.test(s) &&
    (/=/.test(s) || /\\[a-zA-Z]/.test(s))
  ) {
    // Prefer display for multi-step / TeX-heavy solutions
    if (/\\[a-zA-Z]/.test(s) || (s.match(/=/g) || []).length >= 1) {
      s = s.includes("\n") ? s : `$${s}$`;
    }
  }

  // MathText.normalizeMathDelimiters does the rest (bare TeX wrap, long $ chains)
  return s;
}

export async function gradeAnswer(opts: {
  answerType: AnswerType;
  student: string;
  canonical: string;
  tolerance?: number;
  /** When NUMBER_SENSE: exact match only — never ranges / relative tolerance */
  contest?: ContestType | string | null;
  /** Used to recover exact answer when canon was stored as a range */
  solutionMd?: string | null;
}): Promise<GradeResult> {
  const student = opts.student.trim();
  const canonical = opts.canonical.trim();
  if (!student) {
    return { correct: false, reason: "empty", source: "local" };
  }

  const isNs = opts.contest === "NUMBER_SENSE";

  if (opts.answerType === "MULTIPLE_CHOICE") {
    const ok = checkMcAnswer(student, canonical);
    return { correct: ok, reason: ok ? "match" : "choice mismatch", source: "local" };
  }

  if (opts.answerType === "NUMBER") {
    const studentNum = parseNumericToken(student);
    if (studentNum == null || Number.isNaN(studentNum)) {
      return { correct: false, reason: "not a number", source: "local" };
    }

    const range = parseNumericRange(canonical);
    const target = parseNumericToken(canonical);

    // Range canons (e.g. "4399-4861"): accept any answer inside the interval.
    // Also accept exact/approx recovered from the solution when present.
    if (range) {
      const fromSol = extractExactFromSolution(opts.solutionMd || undefined);
      if (studentNum >= range.min && studentNum <= range.max) {
        return { correct: true, reason: "within range", source: "local" };
      }
      if (
        fromSol != null &&
        !Number.isNaN(fromSol) &&
        Math.abs(studentNum - fromSol) < 1e-6
      ) {
        return { correct: true, reason: "matches solution exact", source: "local" };
      }
      // Number Sense: do not invent midpoints — range miss is wrong
      if (isNs) {
        return { correct: false, reason: "outside range", source: "local" };
      }
      return { correct: false, reason: "outside range", source: "local" };
    }

    // Number Sense (non-range): exact match only
    if (isNs) {
      const ok =
        target != null &&
        !Number.isNaN(target) &&
        Math.abs(studentNum - target) < 1e-9;
      return {
        correct: ok,
        reason: ok ? "exact match" : "numeric mismatch",
        source: "local",
      };
    }

    if (target == null || Number.isNaN(target)) {
      return { correct: false, reason: "bad canonical", source: "local" };
    }

    const tol = opts.tolerance ?? 0.01;
    const ok = checkNumberAnswer(String(studentNum), String(target), tol, false);
    return {
      correct: ok,
      reason: ok ? "within tolerance" : "numeric mismatch",
      source: "local",
    };
  }

  if (opts.answerType === "TEXT") {
    const ok = checkTextAnswer(student, canonical);
    return { correct: ok, reason: ok ? "match" : "text mismatch", source: "local" };
  }

  // EXPRESSION — local multi-form match first, then optional math-engine
  const local = expressionsEquivalentLocal(student, canonical);
  if (local.ok) {
    return { correct: true, reason: local.reason, source: "local" };
  }

  const engine = process.env.MATH_ENGINE_URL?.replace(/\/$/, "");
  if (engine) {
    const alts = splitAnswerAlternatives(canonical);
    for (const alt of alts) {
      try {
        const res = await fetch(`${engine}/check`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ student, canonical: alt }),
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            equivalent?: boolean;
            reason?: string;
          };
          if (data.equivalent) {
            return {
              correct: true,
              reason: data.reason || "equivalent",
              source: "math-engine",
            };
          }
        }
      } catch {
        // try next alt / fall through
      }
    }
  }

  return {
    correct: false,
    reason:
      local.reason === "expression mismatch"
        ? "expression mismatch (start math-engine for SymPy)"
        : local.reason,
    source: "local",
  };
}

function tryFractionEqual(a: string, b: string): boolean | null {
  const parse = (s: string) => {
    const m = s.trim().match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
    if (!m) return null;
    const n = Number(m[1]);
    const d = Number(m[2]);
    if (!d || Number.isNaN(n) || Number.isNaN(d)) return null;
    return n / d;
  };
  const x = parse(a);
  const y = parse(b);
  if (x == null || y == null) return null;
  return Math.abs(x - y) < 1e-9;
}
