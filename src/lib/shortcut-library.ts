/**
 * Sample mental-math strategy cards seeded on a fresh install.
 * Two short, original examples; add your own cards in the instructor Shortcuts studio.
 */

export type ShortcutSeed = {
  contest: "NUMBER_SENSE" | "CALCULATOR" | "MATHEMATICS";
  topic: string;
  title: string;
  bodyMd: string;
  position: number;
};

export const SHORTCUT_LIBRARY: ShortcutSeed[] = [
  // ─── Number Sense: Arithmetic ───────────────────────────────────────────
  {
    contest: "NUMBER_SENSE",
    topic: "Arithmetic",
    title: "Multiply by $11$",
    position: 10,
    bodyMd: `Write the first digit, then each pair of consecutive digits added (carry if needed), then the last digit.

**Example:** $523 \\times 11$
- Digits of $523$: $5,2,3$
- $3$ · $2+3=5$ · $5+2=7$ · $5$ → **$5753$**

With carries: $6798 \\times 11 = 74778$.`,
  },
  {
    contest: "NUMBER_SENSE",
    topic: "Arithmetic",
    title: "Multiply by $25$",
    position: 20,
    bodyMd: `$n \\times 25 = \\dfrac{n}{4} \\times 100$. Divide by $4$, then append two zeros (or move the decimal two places).

**Example:** $48 \\times 25 = 12 \\times 100 = 1200$  
$76 \\times 25 = 19 \\times 100 = 1900$`,
  },
];
