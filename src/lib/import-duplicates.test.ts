import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildDuplicateIndex,
  findDraftDuplicates,
  normalizeMeet,
  normalizePromptForMatch,
  normalizeSourceNumbers,
  summarizeDuplicateScan,
  type BankProblemForDedupe,
} from "./import-duplicates";

const bank: BankProblemForDedupe[] = [
  {
    id: "p1",
    status: "PUBLISHED",
    promptMd: "What is $2+2$?",
    canonicalAnswer: "4",
    topic: "Arithmetic",
    sourceProblemNumbers: "1",
    sourceYear: 2025,
    sourceMeet: "Invitational A",
  },
  {
    id: "p2",
    status: "DRAFT",
    promptMd: "Find the area of a circle with radius 3.",
    canonicalAnswer: "9pi",
    topic: "Geometry",
    sourceProblemNumbers: "12",
    sourceYear: 2024,
    sourceMeet: "District",
  },
  {
    id: "p-arch",
    status: "ARCHIVED",
    promptMd: "archived question text here long enough",
    canonicalAnswer: "x",
    topic: "Other",
    sourceProblemNumbers: "99",
    sourceYear: 2020,
    sourceMeet: "State",
  },
];

describe("normalize helpers", () => {
  it("normalizes prompts across latex noise", () => {
    assert.equal(
      normalizePromptForMatch("What is $2+2$?"),
      normalizePromptForMatch("What is 2 + 2?")
    );
  });
  it("normalizes meets", () => {
    assert.equal(normalizeMeet("Invitational A"), "invitational a");
    assert.equal(normalizeMeet("Invitational-A"), "invitational a");
  });
  it("normalizes source numbers", () => {
    assert.equal(normalizeSourceNumbers(" 12 "), "12");
    assert.equal(normalizeSourceNumbers("1-2"), "1-2");
  });
});

describe("findDraftDuplicates", () => {
  const index = buildDuplicateIndex(bank);

  it("matches same source packet problem", () => {
    const r = findDraftDuplicates(
      { promptMd: "totally different wording", sourceNumbers: "1" },
      { sourceYear: 2025, sourceMeet: "Invitational A", index }
    );
    assert.equal(r.isDuplicate, true);
    assert.equal(r.skipCreate, true);
    assert.equal(r.matches[0].problemId, "p1");
    assert.equal(r.matches[0].reason, "source");
  });

  it("matches same prompt on a different meet (flag only)", () => {
    const r = findDraftDuplicates(
      {
        promptMd: "Find the area of a circle with radius 3.",
        sourceNumbers: "5",
      },
      { sourceYear: 2025, sourceMeet: "Invitational B", index }
    );
    assert.equal(r.isDuplicate, true);
    assert.equal(r.skipCreate, false);
    assert.equal(r.matches[0].reason, "prompt");
    assert.equal(r.matches[0].problemId, "p2");
  });

  it("ignores archived bank items", () => {
    const r = findDraftDuplicates(
      {
        promptMd: "archived question text here long enough",
        sourceNumbers: "99",
      },
      { sourceYear: 2020, sourceMeet: "State", index }
    );
    assert.equal(r.isDuplicate, false);
  });

  it("returns clean for new questions", () => {
    const r = findDraftDuplicates(
      { promptMd: "Brand new unique problem about primes.", sourceNumbers: "40" },
      { sourceYear: 2025, sourceMeet: "Invitational A", index }
    );
    assert.equal(r.isDuplicate, false);
    assert.equal(r.skipCreate, false);
  });
});

describe("summarizeDuplicateScan", () => {
  it("counts skipped vs flagged", () => {
    const s = summarizeDuplicateScan([
      {
        isDuplicate: true,
        skipCreate: true,
        matches: [
          {
            problemId: "a",
            status: "DRAFT",
            reason: "source",
            sourceYear: 2025,
            sourceMeet: "A",
            sourceProblemNumbers: "1",
            topic: "t",
            promptPreview: "x",
          },
        ],
      },
      {
        isDuplicate: true,
        skipCreate: false,
        matches: [
          {
            problemId: "b",
            status: "PUBLISHED",
            reason: "prompt",
            sourceYear: null,
            sourceMeet: "",
            sourceProblemNumbers: "",
            topic: "t",
            promptPreview: "y",
          },
        ],
      },
      { isDuplicate: false, skipCreate: false, matches: [] },
    ]);
    assert.equal(s.skipped, 1);
    assert.equal(s.flagged, 1);
    assert.equal(s.uniqueMatches, 2);
  });
});
