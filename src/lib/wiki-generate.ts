/**
 * Problem-specific how-to wiki generation / rewrite (no student API cost).
 * Used by batch scripts and by low-rating auto-rewrite.
 */
import { getXaiClient, TUTOR_MODEL } from "@/lib/ai";
import { wikiForProblem } from "@/lib/wiki-templates";

export type WikiGenInput = {
  contest: string;
  topic: string;
  num?: string | null;
  promptMd: string;
  solutionMd?: string | null;
  canonicalAnswer?: string | null;
  /** Previous wiki (for rewrite context) */
  priorWiki?: string | null;
  /** Why we're rewriting (e.g. low rating) */
  rewriteReason?: string | null;
};

function stripMd(s: string) {
  return String(s || "")
    .replace(/\$\$[\s\S]+?\$\$/g, " [math] ")
    .replace(/\$[^$\n]+?\$/g, " [math] ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}_^]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function shortPrompt(p: string, n = 160) {
  const t = stripMd(p);
  return t.length > n ? t.slice(0, n) + "…" : t;
}

function coachCheck(solution?: string | null) {
  const s = String(solution || "").trim();
  if (!s) return "";
  const brief = s.replace(/\s+/g, " ").slice(0, 240);
  return `\n\n**Coach check:** ${brief}${s.length > 240 ? "…" : ""}`;
}

function isStarred(prompt: string) {
  return (
    /^\s*\*/.test(prompt) ||
    /within\s*5%|±\s*5%|approx/i.test(prompt)
  );
}

/** Deterministic problem-shaped wiki (always available). */
export function generateWikiOffline(p: WikiGenInput): string {
  const num = String(p.num || "?").trim() || "?";
  const topic = p.topic || "this topic";
  const prompt = p.promptMd || "";
  const solution = p.solutionMd || "";
  const low = prompt.toLowerCase();
  const check = coachCheck(solution);
  const star = isStarred(prompt);
  const est = star
    ? "\n- Starred (★) items allow ±5% — estimate fast, then tighten if time."
    : "";
  const head = shortPrompt(prompt);

  // Prefer solution-forward rewrite when we have coach notes
  if (solution.trim().length > 20) {
    return `**Problem #${num} — ${topic} (rewritten steps)**
${head}

**Steps**
1. Read what is asked and every given number/unit.
2. Follow this path from the solution notes (without skipping to the final blank if you can avoid it):
   ${solution.replace(/\s+/g, " ").slice(0, 320)}${solution.length > 320 ? "…" : ""}
3. Check units, signs, and the answer form the stem wants.
4. ${star ? "Stay within ±5% if starred." : "Prefer exact over estimate."}

**Watch out**
- The previous tip sheet was rated unclear — go slower on setup and labeling.${est}${check}`;
  }

  // Pattern snippets (aligned with batch filler)
  if (/\bgcd\b|\blcm\b|greatest common|least common/i.test(low)) {
    return `**Problem #${num} — GCD / LCM**
${head}

**Steps**
1. Factor into primes (or use Euclidean algorithm for GCD).
2. GCD = min exponents of shared primes; LCM = max exponents of all primes.
3. Multiply the resulting prime powers.

**Watch out**
- For three+ numbers, still use min/max across the whole set.${check}`;
  }

  if (/%|percent/i.test(prompt) || topic === "Percents") {
    return `**Problem #${num} — percents**
${head}

**Steps**
1. Convert % → decimal or friendly fraction ($x\\% = x/100$).
2. Multiply by the base; chain “of” left-to-right.
3. Match answer form (money, decimal, mixed number).

**Watch out**
- “Of” multiplies; “increased by” adds after the percent of base.${check}`;
  }

  if (/remainder|÷|divides|\bmod\b/i.test(low)) {
    return `**Problem #${num} — division / remainder**
${head}

**Steps**
1. $n = q\\cdot d + r$ with $0 \\le r < d$.
2. Report remainder $r$, or mixed number $q\\,r/d$ if asked.

**Watch out**
- Remainder is never ≥ the divisor.${check}`;
  }

  if (/reflect|enlarg|perimeter|circle|triangle|\bsquare\b/i.test(low)) {
    return `**Problem #${num} — geometry**
${head}

**Steps**
1. Sketch and label.
2. Use distance, Pythagoras, area, or scale factor $k$ (perimeter scales by $k$, area by $k^2$).
3. Round only as the stem requires.

**Watch out**
- Radius vs diameter; linear vs area scaling.${est}${check}`;
  }

  if (/sequence|term of|\.\.\.|\\dots/i.test(low) || topic === "Sequences") {
    return `**Problem #${num} — sequences**
${head}

**Steps**
1. List terms / first differences (and second if needed).
2. Match arithmetic, geometric, triangular $T_n=n(n+1)/2$, or quadratic pattern.
3. Evaluate the index asked.

**Watch out**
- Off-by-one on $n$.${check}`;
  }

  if (
    /\\^|\\sqrt|root|exponent/i.test(prompt) ||
    topic === "Exponents & Roots"
  ) {
    return `**Problem #${num} — exponents & roots**
${head}

**Steps**
1. Same base → add/subtract/multiply exponents carefully.
2. Pull perfect powers out of roots; $\\sqrt a\\sqrt b=\\sqrt{ab}$ when $a,b\\ge 0$.
3. Evaluate; simplify signs.

**Watch out**
- Negative exponents are reciprocals; $(a+b)^2 \\ne a^2+b^2$.${est}${check}`;
  }

  if (p.contest === "CALCULATOR" || topic === "Numerical") {
    return `**Problem #${num} — calculator numerical**
Type carefully:

> ${head}

**Steps**
1. Set DEG/RAD if trig appears.
2. Enter with parentheses matching the printed grouping.
3. Round to three significant digits (calculator-contest style) unless told otherwise.

**Watch out**
- Negative bases and fraction bars need extra parentheses.${check}`;
  }

  // Topic template + problem focus
  const base = wikiForProblem({
    topic,
    promptMd: prompt,
    contest: p.contest,
  });
  return `**Problem #${num} — ${topic}**
${head}

${base}${check}`;
}

/** Prefer Grok rewrite when key is set; fall back offline. */
export async function rewriteWikiForProblem(
  p: WikiGenInput
): Promise<{ wikiMd: string; usedAi: boolean }> {
  const offline = generateWikiOffline(p);
  if (!process.env.XAI_API_KEY) {
    return { wikiMd: offline, usedAi: false };
  }

  try {
    const client = getXaiClient();
    const res = await client.chat.completions.create({
      model: TUTOR_MODEL,
      temperature: 0.4,
      max_tokens: 700,
      messages: [
        {
          role: "system",
          content: `You rewrite student-facing HOW-TO wikis for contest math (Number Sense, Calculator Applications, Mathematics).

Rules:
- Markdown + LaTeX with $...$ / $$...$$ only (KaTeX).
- Structure: short bold title, **Steps** (numbered, beginner-clear), **Watch out** (2–4 bullets).
- Be problem-specific, not a generic topic lecture.
- Do NOT dump only the final answer; teach the method. A brief coach-check path is OK.
- Keep under ~180 words.
- Return ONLY the wiki markdown, no preamble.`,
        },
        {
          role: "user",
          content: [
            `Contest: ${p.contest}`,
            `Topic: ${p.topic}`,
            `Source #: ${p.num || "?"}`,
            p.rewriteReason
              ? `Why rewrite: ${p.rewriteReason}`
              : "Why rewrite: students rated the previous wiki low.",
            "",
            "Problem prompt:",
            p.promptMd.slice(0, 1200),
            "",
            p.solutionMd
              ? `Solution notes (for coaching, not as the whole wiki):\n${String(p.solutionMd).slice(0, 600)}`
              : "",
            p.canonicalAnswer
              ? `Canonical answer form: ${p.canonicalAnswer}`
              : "",
            "",
            "Previous wiki (rated poorly):",
            String(p.priorWiki || "").slice(0, 800) || "(empty)",
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
    });
    const text = String(res.choices[0]?.message?.content || "")
      .replace(/^```(?:md|markdown)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    if (text.length >= 80) {
      return { wikiMd: text, usedAi: true };
    }
  } catch {
    // fall through
  }
  return { wikiMd: offline, usedAi: false };
}

/** Stars at or below this trigger an automatic rewrite. */
export const WIKI_LOW_RATING_THRESHOLD = 2;
/** Cap automatic rewrites so a stubborn problem does not thrash forever. */
export const WIKI_MAX_AUTO_REWRITES = 5;
