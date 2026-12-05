/**
 * Pure math-delimiter helpers (no React / KaTeX CSS).
 * Used by MathText for student-facing LaTeX rendering.
 */

/**
 * True when a closed $...$ span should be math, not currency prose.
 * Long TeX (solutions, tutor replies) must still count as math — length alone
 * is not a reject signal when TeX commands or operators are present.
 */
export function looksLikeMathInner(inner: string): boolean {
  const t = inner.trim();
  if (!t) return false;

  // Strong math signals — allow any length
  if (/\\[a-zA-Z]+/.test(t)) return true;
  if (/[\^_{}]/.test(t)) return true;
  if (/[√∞∑∫≤≥≠≈·×÷]/.test(t)) return true;
  // Equations / multi-step chains: a = b = c
  if (/=/.test(t) && /[\d\\a-zA-Z]/.test(t)) return true;
  // Fraction slash forms: 3/4, a/b
  if (/^\s*[\d.a-zA-Z]+\s*\/\s*[\d.a-zA-Z]+\s*$/.test(t)) return true;

  // Currency / prose mash (two prices glued into one $...$, or "49.99 for … and")
  if (
    /\b(for|and|the|with|from|into|ordered|paid|side of|broccoli|cost|price|each|admission|ticket|pass|charges?|costs?|dollar|saved)\b/i.test(
      t
    ) &&
    /\d/.test(t) &&
    !/\\[a-zA-Z]/.test(t) &&
    !/[\^_]/.test(t)
  ) {
    return false;
  }
  if (
    (t.length > 48 || /,\s/.test(t)) &&
    /\b(for|and|the|with|from|into|ordered|paid|side of|broccoli|cost|price|each)\b/i.test(
      t
    )
  ) {
    return false;
  }
  if (t.length > 80 && !/[\d\\=+\-*/^_]/.test(t)) return false;

  // Money-like amounts as “math” often break currency prose — leave as text
  // unless operators are present (true arithmetic)
  if (
    /^[\d,.]+$/.test(t) &&
    (/,/.test(t) || /\.\d{2}$/.test(t)) &&
    !/[+\-*/=]/.test(t)
  ) {
    return false;
  }

  // Pure number or simple arithmetic: $72$, $3.14$, $1+2$
  if (/^[\d\s.,+\-*/()·×÷]+$/.test(t)) return true;
  // Short symbolic: $s$, $n$, $AB$
  if (/^[a-zA-Z][a-zA-Z0-9]*$/.test(t) && t.length <= 12) return true;
  // Short expression with letters + operators
  if (t.length <= 60 && /[a-zA-Z]/.test(t) && /[+\-*/()]/.test(t)) return true;

  return false;
}

function createStash() {
  const blocks: string[] = [];
  const stash = (m: string) => {
    const i = blocks.length;
    blocks.push(m);
    return `\uE000MATH${i}\uE001`;
  };
  const restore = (s: string) =>
    s.replace(/\uE000MATH(\d+)\uE001/g, (_m, i) => blocks[Number(i)] ?? "");
  return { stash, restore };
}

/**
 * Fix common AI tutor TeX mistakes that break KaTeX rendering.
 * Safe to run inside math spans (does not insert new $ delimiters).
 */
export function fixCommonAiTex(raw: string): string {
  let s = String(raw || "");

  // \dot used as multiplication (should be \cdot) — e.g. 2\dot30\dot1
  s = s.replace(/\\dot(?!\s*\{)/g, "\\cdot ");

  // Unicode operators → TeX
  s = s.replace(/×/g, "\\times ");
  s = s.replace(/÷/g, "\\div ");
  s = s.replace(/·/g, "\\cdot ");

  // Prefer ^{n} over bare ^n for KaTeX reliability
  s = s.replace(/\^(\d+)/g, "^{$1}");

  return s;
}

/**
 * Wrap undelimited TeX command runs in $...$ so remark-math/KaTeX can render them.
 * Assumes existing $...$ / $$...$$ have already been stashed.
 */
export function wrapBareTexCommands(raw: string): string {
  if (!raw || !/\\[a-zA-Z]/.test(raw)) return raw;

  let s = raw;

  // Match \command and braced/bracketed args
  s = s.replace(
    /\\[a-zA-Z]+\*?(?:\s*(?:\[[^\]]*\]|\{[^{}]*\}))*/g,
    (cmd) => {
      // Skip if already inside a stashed placeholder
      if (cmd.includes("\uE000")) return cmd;
      return `$${cmd}$`;
    }
  );

  s = s.replace(/\$\s*\$/g, " ");
  for (let i = 0; i < 4; i++) {
    s = s.replace(
      /\$([^$]+)\$(\s*([=+\-*/,]|\\times|\\cdot|\\div)\s*)\$([^$]+)\$/g,
      (_m, a, mid, _op, b) => `$${a}${mid}${b}$`
    );
  }

  return s;
}

/**
 * Normalize LaTeX delimiters and keep currency `$` from becoming math.
 * Single stash pipeline so placeholders are never lost mid-transform.
 */
/**
 * Escape prose currency so remark-math never pairs $price … $price as one math span.
 * e.g. "charges $49.99 for a one-day … and $81.99 for a two-day"
 * Does not touch \$ already escaped or $$ display math (handled after stash).
 */
export function escapeCurrencyDollars(raw: string): string {
  let s = String(raw || "");
  // $\$10.00$ / $ \$ 10.00 $ → plain \$10.00
  s = s.replace(
    /\$\s*\\+\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*\$/g,
    (_m, amount: string) => `\\$${amount}`
  );
  s = s.replace(/\$\s*\\+\s*\$(\d)/g, (_m, d: string) => `\\$${d}`);

  // $49.99 / $1,200.00 / $5 — amount then space, punct, end, or words like "for"/"and"
  // Not $3+4 or $x^2 (no digit immediately after $ in those cases for letters)
  s = s.replace(
    /(?<!\\)\$(?=(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+\.\d{1,2}|\d+)(?:\s|[.,;:!?)"'\]}]|$|(?=\s*(?:for|and|to|or|each|per)\b)))/gi,
    "\\$"
  );
  // Remaining bare $ before a digit (e.g. end of sentence "$81.99.")
  s = s.replace(/(?<![\\])\$(?=\d)/g, "\\$");
  // Residual `\$12.34$` half-converted money
  s = s.replace(/\\\$(\d[\d,]*(?:\.\d+)?)\$/g, (_m, amount: string) => `\\$${amount}`);
  return s;
}

export function normalizeMathDelimiters(raw: string): string {
  if (!raw) return "";
  let s = String(raw);

  // Unescape over-escaped backslashes from some JSON stores (\\frac → \frac)
  s = s.replace(/\\\\([a-zA-Z])/g, "\\$1");

  // Import/OCR glitches: stray * glued to math (renders as a random asterisk)
  // e.g. "$*207 + 5 = $" or "*207 + 5" at line start
  s = s.replace(/\$\*/g, "$");
  s = s.replace(/(^|[\n\r])\s*\*(?=\s*\$?\d)/g, "$1");
  s = s.replace(/(^|[\n\r])\s*\*(?=\s*[(\d])/g, "$1");

  // \( ... \) and \[ ... \]
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => `$${inner}$`);
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => `$$${inner}$$`);

  const { stash, restore } = createStash();

  // Stash display math FIRST so currency escape never touches $$
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner) =>
    stash(`$$${fixCommonAiTex(inner)}$$`)
  );

  // Stash real inline math before currency escape (so $x^2$ / $3+4$ stay math)
  s = s.replace(/\$([^\$\n]+?)\$/g, (full, inner: string) => {
    const fixed = fixCommonAiTex(inner);
    if (looksLikeMathInner(fixed)) return stash(`$${fixed}$`);
    // Pure money amount wrapped in $…$ → escaped currency, no math mode
    const amount = fixed.trim();
    if (/^[\d,.]+$/.test(amount)) return `\\$${amount}`;
    // Prose wrongly paired as $49.99 for … and $ → leave for currency pass
    return full;
  });

  // Escape currency $ so a second price never closes a false math span
  s = escapeCurrencyDollars(s);

  // Outside math only: hygiene that doesn't fight brace wrapping
  s = s.replace(/\\dot(?!\s*\{)/g, "\\cdot ");
  s = s.replace(/×/g, "\\times ");
  s = s.replace(/÷/g, "\\div ");
  // Bare 29^2 → $29^{2}$ (only unbraced powers still outside math)
  s = s.replace(/(\b\d+)\^(\d+)\b/g, (_m, base, exp) => `$${base}^{${exp}}$`);
  s = wrapBareTexCommands(s);

  // Stash anything we just wrapped
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (m) => stash(m));
  s = s.replace(/\$([^\$\n]+?)\$/g, (full, inner: string) => {
    if (looksLikeMathInner(inner)) return stash(full);
    const amount = String(inner || "").trim();
    if (/^[\d,.]+$/.test(amount)) return `\\$${amount}`;
    return full;
  });

  // Final currency sweep for any remaining bare $digit
  s = escapeCurrencyDollars(s);

  // Ensure GFM tables have a blank line before them
  s = s.replace(/([^\n])\n(\|[^\n]+\|\s*\n\|[-:| \t]+\|)/g, "$1\n\n$2");

  return restore(s);
}

/** Student-facing prep for solutions / tutor / wiki */
export function prepareReadableMath(raw: string | null | undefined): string {
  return normalizeMathDelimiters(String(raw || "").trim());
}
