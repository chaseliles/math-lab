/**
 * Student how-to wiki templates (no AI cost).
 * Used on import and as fallback when generating wikis.
 */

export function wikiTemplateForTopic(topic: string, extra?: string): string {
  const base: Record<string, string> = {
    Geometry:
      "**What to know**\n- Right triangles: $a^2+b^2=c^2$\n- Area $\\frac12 bh$; special triangles $30\\!^\\circ\\!$-$60\\!^\\circ\\!$-$90\\!^\\circ$, $45\\!^\\circ\\!$-$45\\!^\\circ\\!$-$90\\!^\\circ$\n- Circles: $A=\\pi r^2$, sector $\\frac{\\theta}{360}\\pi r^2$\n\n**Steps**\n1. Sketch and label.\n2. Pick formula / theorem.\n3. Solve; check units.\n\n**Watch out**\n- Radius vs diameter; degrees vs radians.",
    "Algebra I":
      "**What to know**\n- Isolate the variable; reverse operations.\n- Distribute: $a(b+c)=ab+ac$.\n\n**Steps**\n1. Expand.\n2. Combine like terms.\n3. Move variables / constants.\n4. Divide to finish.\n\n**Watch out**\n- Sign errors.",
    "Algebra II":
      "**What to know**\n- $f(a)$ means substitute $x=a$.\n- Factoring, quadratics, exponent rules.\n\n**Steps**\n1. Substitute carefully.\n2. Simplify.\n3. Check arithmetic.\n\n**Watch out**\n- $(x+y)^2 \\neq x^2+y^2$.",
    "Pre-calculus":
      "**What to know**\n- Unit circle values ($\\sin,\\cos,\\tan$).\n- Identities and inverses.\n\n**Steps**\n1. Recognize the form / angle.\n2. Apply identity or standard value.\n3. Simplify.\n\n**Watch out**\n- DEG vs RAD.",
    Calculus:
      "**What to know**\n- Power rule $\\frac{d}{dx}x^n=nx^{n-1}$.\n- Differentiate first, then evaluate.\n\n**Steps**\n1. Differentiate.\n2. Plug in $x$.\n3. Simplify.\n\n**Watch out**\n- Don't evaluate before differentiating.",
    Statistics:
      "**What to know**\n- $z=\\dfrac{x-\\mu}{\\sigma}$.\n- Mean, SD, normal basics.\n\n**Steps**\n1. Identify $\\mu,\\sigma,x$.\n2. Compute $z$ or statistic.\n3. Interpret if asked.\n\n**Watch out**\n- Population vs sample SD.",
    Arithmetic:
      "**What to know**\n- Mental strategies: factor, break apart, identities.\n\n**Steps**\n1. Rewrite for easy mental math.\n2. Compute carefully left to right / by PEMDAS.\n\n**Watch out**\n- Order of operations.",
    Percents:
      "**What to know**\n- $x\\%$ of $n=\\frac{x}{100}n$.\n- $10\\%=n/10$, $25\\%=n/4$, etc.\n\n**Steps**\n1. Convert % → fraction/decimal.\n2. Multiply.\n\n**Watch out**\n- \"Of\" means multiply.",
    "Fractions & Decimals":
      "**What to know**\n- Convert between fractions and decimals.\n- Common denominators for +/−.\n\n**Steps**\n1. Convert if needed.\n2. Operate.\n3. Simplify.\n\n**Watch out**\n- Place value with decimals.",
    "Exponents & Roots":
      "**What to know**\n- $a^m a^n=a^{m+n}$, $(a^m)^n=a^{mn}$.\n- Perfect squares/cubes for roots.\n\n**Steps**\n1. Simplify powers/roots.\n2. Combine.\n\n**Watch out**\n- $(a+b)^2 \\neq a^2+b^2$.",
    "Algebra shortcuts":
      "**What to know**\n- $(x+y)^2$, $x^2+y^2=(x+y)^2-2xy$, difference of squares.\n\n**Steps**\n1. Spot the identity.\n2. Apply mentally.\n3. Check with small cases if unsure.",
    "Geometry shortcuts":
      "**What to know**\n- Fast area/perimeter formulas; 3-4-5 and 5-12-13 triples.\n\n**Steps**\n1. Identify the figure.\n2. Apply the shortcut formula.\n3. Simplify.",
    Sequences:
      "**What to know**\n- Arithmetic: $a_n=a_1+(n-1)d$.\n- Geometric: $a_n=a_1 r^{n-1}$.\n\n**Steps**\n1. Find pattern (add or multiply).\n2. Write formula or next terms.",
    "Number theory":
      "**What to know**\n- Divisibility, GCD/LCM, primes, mods.\n\n**Steps**\n1. Factor if useful.\n2. Apply divisibility or modular arithmetic.",
    Numerical:
      "**What to know**\n- Estimate first; use parentheses on the calculator.\n\n**Steps**\n1. Enter carefully.\n2. Round only at the end if required.\n\n**Watch out**\n- DEG vs RAD for trig.",
    Stated:
      "**What to know**\n- Translate words → formula ($I=Prt$, $d=rt$, etc.).\n\n**Steps**\n1. List knowns.\n2. Choose formula.\n3. Solve with calculator.\n\n**Watch out**\n- Units and % as decimals.",
    "Director's choice":
      "**What to know**\n- Read carefully; may be an uncommon topic.\n\n**Steps**\n1. Identify the underlying course idea.\n2. Apply standard tools.\n3. Check reasonableness.",
  };

  const body =
    base[topic] ||
    `**What to know**\n- Core ideas for **${topic || "this topic"}**.\n\n**Steps**\n1. Read carefully.\n2. Choose a method.\n3. Check reasonableness.\n\n**Watch out**\n- Algebraic and arithmetic slips.`;

  return extra ? `${body}\n\n${extra}` : body;
}

/** Enrich template with a one-line problem-specific focus (no AI). */
export function wikiForProblem(opts: {
  topic: string;
  promptMd?: string;
  contest?: string;
}): string {
  const prompt = (opts.promptMd || "").slice(0, 200);
  let extra = "";
  const p = prompt.toLowerCase();
  if (/right|pythag|leg|hypotenuse/.test(p))
    extra = "**This item:** Look for a right triangle / Pythagorean triple.";
  else if (/sector|arc|radius|diameter|circle|π|\\pi/.test(p))
    extra = "**This item:** Circle / sector formula — confirm radius vs diameter.";
  else if (/percent|%/.test(p))
    extra = "**This item:** Convert the percent before multiplying.";
  else if (/mean|median|z-?score|standard deviation|probability/.test(p))
    extra = "**This item:** Identify which statistic is asked for.";
  else if (/derivative|integral|limit|\\frac\{d\}/.test(p))
    extra = "**This item:** Differentiate (or integrate) before substituting numbers.";
  else if (/matrix|determinant|inverse/.test(p))
    extra = "**This item:** Set up the matrix carefully; check dimensions.";

  return wikiTemplateForTopic(opts.topic, extra || undefined);
}
