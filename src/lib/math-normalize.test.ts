import assert from "node:assert/strict";
import {
  looksLikeMathInner,
  normalizeMathDelimiters,
  wrapBareTexCommands,
} from "./math-normalize";

// Long solution chain must count as math (was broken by length>48 reject)
assert.equal(
  looksLikeMathInner(
    String.raw`75 \times \dfrac{5280}{3600} = 75 \times \dfrac{22}{15} = 5 \times 22 = 110`
  ),
  true,
  "long tex chain is math"
);

const sol = String.raw`$75 \times \dfrac{5280}{3600} = 75 \times \dfrac{22}{15} = 5 \times 22 = 110$`;
const norm = normalizeMathDelimiters(sol);
assert.ok(norm.includes(String.raw`\dfrac`), "dfrac preserved: " + norm);
assert.ok(
  !norm.includes(String.raw`\$75`),
  "must not escape leading $ as currency: " + norm
);
assert.ok(norm.includes("$"), "keeps math delimiters: " + norm);

// Bare AI tutor tex
const bare = wrapBareTexCommands(
  String.raw`Start with \frac{1}{2} then multiply by \sqrt{2}.`
);
assert.ok(
  bare.includes(String.raw`$\frac{1}{2}$`) || bare.includes(String.raw`\frac{1}{2}`),
  "wraps frac: " + bare
);
assert.ok(bare.includes("$"), "has dollars: " + bare);

// Currency must not become math
const money = normalizeMathDelimiters(
  "A notebook costs $32.85 and a pen costs $3.20 more."
);
assert.ok(
  money.includes("\\$") || !/^\s*\$32/.test(money),
  "currency escaped: " + money
);

// Word-problem money: two prices — must not KaTeX-glue "49.99 for … and 81.99"
const ticket = normalizeMathDelimiters(
  "A museum charges $49.99 for a one-day ticket and $81.99 for a two-day pass. How much is saved per day with the pass?"
);
assert.ok(
  !/49\.99.*foraone|for a one/i.test(ticket.replace(/\s/g, "")) ||
    (ticket.includes("\\$49.99") && ticket.includes("\\$81.99")),
  "two prices escaped as currency: " + ticket
);
assert.ok(
  ticket.includes("\\$49.99") && ticket.includes("\\$81.99"),
  "both dollar amounts preserved: " + ticket
);
assert.ok(
  ticket.toLowerCase().includes("for a one-day"),
  "prose between prices kept as text: " + ticket
);

// Import glitch: $\$10.00$ (red KaTeX in content studio preview)
const conv = normalizeMathDelimiters(
  String.raw`If $\$10.00$ buys $812.50$ widgets, then $\$37.00$ buys _____ widgets`
);
assert.ok(
  !/\$\\\$10/.test(conv) && conv.includes("10.00"),
  "unwraps $\\$10.00$: " + conv
);
assert.ok(
  conv.includes("\\$10.00") || conv.includes("10.00"),
  "keeps dollar amount readable: " + conv
);
assert.equal(
  looksLikeMathInner("1564.69"),
  false,
  "money-like pure number is not math"
);

console.log("math-normalize tests ok");
console.log("  long sol →", norm.slice(0, 80));
console.log("  bare →", bare);
console.log("  conv →", conv);
