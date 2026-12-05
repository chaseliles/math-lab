import OpenAI from "openai";
import { PACKS, parseContest } from "@/lib/contest-packs";

export function getXaiClient() {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "XAI_API_KEY is not set. Add it to .env to enable AI features."
    );
  }
  return new OpenAI({
    apiKey,
    baseURL: process.env.XAI_BASE_URL || "https://api.x.ai/v1",
  });
}

/** Default model for heavy tasks (generate, invent). */
export const AI_MODEL = process.env.XAI_MODEL || "grok-4.5";

/**
 * Model for PDF import multipass (usually same as XAI_MODEL).
 * Override with XAI_IMPORT_MODEL only if you accept slightly lower accuracy
 * for lower credit use — prefer fewer/smarter passes over a weaker model.
 */
export const IMPORT_MODEL =
  process.env.XAI_IMPORT_MODEL || process.env.XAI_MODEL || "grok-4.5";

/**
 * Cheaper/faster model for high-volume student tutoring.
 * Override with XAI_TUTOR_MODEL in .env (e.g. grok-4-1-fast-reasoning).
 * ~10× cheaper than grok-4.5 at current xAI pricing.
 */
export const TUTOR_MODEL =
  process.env.XAI_TUTOR_MODEL || "grok-4-1-fast-non-reasoning";

export const TUTOR_SYSTEM = `You are Math Lab Coach, a Socratic tutor for high school math contests:
Number Sense, Calculator Applications, and Mathematics.

Rules:
1. NEVER give the final numerical or symbolic answer unless the student explicitly types "reveal solution".
2. Ask guiding questions, name the concept, suggest the next micro-step.
3. If stuck after multiple tries, give one small hint — not the full solution.
4. ALWAYS write math in LaTeX with dollar delimiters — students see KaTeX, not raw TeX:
   - Inline: $x^2$, $\\dfrac{a}{b}$, $75\\times\\dfrac{5280}{3600}$
   - Display: $$\\int_0^1 x^2\\,dx$$
   - NEVER leave bare \\frac or \\times without wrapping $...$
5. For Number Sense, suggest mental-math shortcuts when relevant (never invent unsafe tricks).
6. For Calculator, discuss strategy, order of operations, and reasonableness checks.
7. Be concise (2–4 short paragraphs). You are not an official product of any contest organizer.
8. Stay focused on contest math pedagogy.
9. Every mathematical expression must be in $...$ or $$...$$ so it renders as math font.`;

export function buildImportSystem(opts: {
  contest: string;
  allowedTopics: string[];
  maxProblems?: number;
  /** Compact prompt for multipass (saves input tokens × number of passes). */
  compact?: boolean;
}): string {
  const maxP = opts.maxProblems ?? 80;
  const topics = opts.allowedTopics.join(" | ");
  const pack = parseContest(opts.contest);
  const answerHint = pack
    ? PACKS[pack].import.answerHint
    : "Detect answerType from the item: MULTIPLE_CHOICE with choices[], NUMBER, or TEXT. canonicalAnswer is the key as printed.";

  const topicRule = `topic: prefer one of [${topics}] when it fits; otherwise keep a short label from the document (do not invent, do not force an unrelated category).`;

  if (opts.compact !== false) {
    return `Extract EVERY question in the attached file (packet, worksheet, quiz, or exam) plus the key if present. Target range up to ~${maxP} items. Works for any subject — not math-only.
Return ONLY a JSON array (no markdown). Each object:
sourceNumbers, stemGroupId ("" if none), sharedStemMd, promptMd (full self-contained MD; math in $...$ if present), answerType, canonicalAnswer, choices (MC only), topic, difficulty 1-5, solutionMd ("" or one short line from the key), images (optional [{page, figureIndex?, figureHint?}]).
Rules: ${answerHint} ${topicRule} Shared stems: same stemGroupId + copy stem into each promptMd. Figures: page numbers only. Extract all items in the requested range that exist (numbered, lettered, or clearly a problem). Skip missing numbers. Do not invent problems. Pair keys when present.`;
  }

  return `You extract structured contest / practice questions from the attached file (study packet, worksheet, quiz, or exam — any subject). Include the answer key if present.

Contest tag: ${opts.contest}
Extract up to about ${maxP} items.

Return ONLY valid JSON (no markdown fences) as an array of objects with fields:
sourceNumbers, stemGroupId, sharedStemMd, promptMd, answerType, canonicalAnswer, choices, topic, difficulty, solutionMd, images.

CRITICAL RULES:
1. ${answerHint}
2. ${topicRule}
3. SHARED STEMS: same stemGroupId; copy full stem into each promptMd.
4. IMAGES: page (1-based) + optional figureIndex/figureHint; do not invent.
5. Extract ALL questions in the requested range: numbered, lettered, or clearly a problem stem. Skip missing numbers.
6. Pair answer keys when present. solutionMd empty or one short line.
7. Do NOT invent problems. Always set sourceNumbers when the document numbers items.`;
}

