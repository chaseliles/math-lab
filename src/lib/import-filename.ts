import type { ContestType } from "@prisma/client";
import { PACKS } from "@/lib/contest-packs";

/** Meet letter codes from study-packet filenames. */
export const MEET_CODE_LABELS: Record<string, string> = {
  A: "Invitational A",
  B: "Invitational B",
  D: "District",
  R: "Regional",
  S: "State",
};

export type ParsedImportFilename = {
  contest: ContestType | null;
  sourceYear: string | null;
  sourceMeet: string | null;
  meetCode: string | null;
  /** full = contest + meet + year; partial = some fields; none = nothing useful */
  confidence: "full" | "partial" | "none";
  /** Human-readable notes (e.g. "Could not detect contest"). */
  notes: string[];
};

/** Match contest at start of basename or first token. `_` is a word char, so avoid `\b`. */
const CONTEST_PATTERNS: { re: RegExp; contest: ContestType }[] = Object.values(
  PACKS
).flatMap((pack) =>
  pack.import.filenamePatterns.map((src) => ({
    re: new RegExp(src, "i"),
    contest: pack.id,
  }))
);

/** Expand 2-digit school year (25 → 2025). 4-digit years pass through. */
export function expandYearToken(raw: string): string | null {
  if (/^\d{4}$/.test(raw)) return raw;
  if (/^\d{2}$/.test(raw)) {
    const yy = Number(raw);
    // Packet years are 2000s; treat 00–99 as 2000–2099.
    return String(2000 + yy);
  }
  return null;
}

/**
 * Parse study-packet filenames.
 *
 * Expected shape (flexible separators):
 *   {Category}[…]{A|B|D|R|S}{sep}{year}
 *
 * Examples:
 *   NumberSense_StudyPacket_A_25.pdf  → Number Sense, Invitational A, 2025
 *   Math_StudyPacket_B_24.pdf         → Mathematics, Invitational B, 2024
 *   CalculatorApp_StudyPacket_D_2025  → Calculator, District, 2025
 *   Math_R_26.pdf                     → Mathematics, Regional, 2026
 */
export function parseImportFilename(fileName: string): ParsedImportFilename {
  const notes: string[] = [];
  const base = fileName.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/i, "");
  if (!base.trim()) {
    return emptyParse(["Empty filename"]);
  }

  // Split on common separators; keep letter/year tokens intact.
  const tokens = base
    .split(/[_\-\s.]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  let sourceYear: string | null = null;
  let meetCode: string | null = null;
  let yearTokenIndex = -1;
  let meetTokenIndex = -1;

  // Year: prefer last token that looks like a year.
  for (let i = tokens.length - 1; i >= 0; i--) {
    const y = expandYearToken(tokens[i]);
    if (y) {
      sourceYear = y;
      yearTokenIndex = i;
      break;
    }
  }

  // Meet code: single A/B/D/R/S, usually immediately before the year.
  const meetCandidates: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (i === yearTokenIndex) continue;
    const t = tokens[i].toUpperCase();
    if (t in MEET_CODE_LABELS) meetCandidates.push(i);
  }
  if (meetCandidates.length) {
    // Prefer token right before the year; else last meet token.
    const beforeYear =
      yearTokenIndex >= 0
        ? meetCandidates.filter((i) => i < yearTokenIndex).at(-1)
        : undefined;
    meetTokenIndex =
      beforeYear !== undefined
        ? beforeYear
        : meetCandidates[meetCandidates.length - 1];
    meetCode = tokens[meetTokenIndex].toUpperCase();
  }

  // Contest: match start of basename (handles CalculatorApp without split issues).
  let contest: ContestType | null = null;
  const start = base.replace(/[_\-\s.]+/g, " ").trim();
  for (const { re, contest: c } of CONTEST_PATTERNS) {
    if (re.test(start) || re.test(base)) {
      contest = c;
      break;
    }
  }
  // Fallback: first token only
  if (!contest && tokens[0]) {
    for (const { re, contest: c } of CONTEST_PATTERNS) {
      if (re.test(tokens[0])) {
        contest = c;
        break;
      }
    }
  }

  if (!contest) notes.push("Could not detect contest from filename");
  if (!meetCode) notes.push("Could not detect meet code (A/B/D/R/S)");
  if (!sourceYear) notes.push("Could not detect year");

  const filled = [contest, meetCode, sourceYear].filter(Boolean).length;
  const confidence: ParsedImportFilename["confidence"] =
    filled === 3 ? "full" : filled === 0 ? "none" : "partial";

  return {
    contest,
    sourceYear,
    sourceMeet: meetCode ? MEET_CODE_LABELS[meetCode] : null,
    meetCode,
    confidence,
    notes,
  };
}

function emptyParse(notes: string[]): ParsedImportFilename {
  return {
    contest: null,
    sourceYear: null,
    sourceMeet: null,
    meetCode: null,
    confidence: "none",
    notes,
  };
}

export function contestLabel(contest: ContestType): string {
  return PACKS[contest]?.name || contest.replace(/_/g, " ");
}
