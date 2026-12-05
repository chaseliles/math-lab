import assert from "node:assert/strict";
import {
  appendCanonicalAlternate,
  normalizeRawAnswer,
  rawAnswersMatch,
} from "./instructor-grade";

function main() {
  assert.equal(normalizeRawAnswer(" 4 / 3 "), "4/3");
  assert.equal(rawAnswersMatch("4/3", "4 / 3"), true);
  assert.equal(rawAnswersMatch("4/3", "5/3"), false);
  assert.equal(rawAnswersMatch("1.5", "3/2"), true);

  {
    const r = appendCanonicalAlternate("\\frac{4}{3}", "4/3");
    // numeric match → no duplicate append
    assert.equal(r.changed, false);
  }
  {
    const r = appendCanonicalAlternate("108", "1.08");
    assert.equal(r.changed, true);
    assert.ok(r.next.includes("108"));
    assert.ok(r.next.includes("1.08"));
  }
  {
    const r = appendCanonicalAlternate("", "4/3");
    assert.equal(r.next, "4/3");
    assert.equal(r.changed, true);
  }

  console.log("instructor-grade tests ok");
}

main();
