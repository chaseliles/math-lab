import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assembleMockTest,
  assembleWithDifficultyRamp,
  bandCounts,
  contiguizeStemGroups,
  effectiveDifficulty,
  matchCalcSection,
  sortEasyToHard,
  type AssemblyProblem,
} from "./mock-assembly";

function makeBank(
  n: number,
  opts: Partial<AssemblyProblem> & { contest?: AssemblyProblem["contest"] } = {}
): AssemblyProblem[] {
  const contest = opts.contest || "MATHEMATICS";
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    contest,
    topic: opts.topic || ["Algebra I", "Geometry", "Algebra II", "Calculus"][i % 4],
    difficulty: opts.difficulty ?? (1 + (i % 5)),
    answerType: opts.answerType || "MULTIPLE_CHOICE",
    stemGroupId: opts.stemGroupId || "",
    tagsJson: opts.tagsJson || "[]",
  }));
}

/** Deterministic RNG from seed */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe("bandCounts", () => {
  it("splits evenly", () => {
    assert.deepEqual(bandCounts(60), [15, 15, 15, 15]);
    assert.deepEqual(bandCounts(80), [20, 20, 20, 20]);
    assert.deepEqual(bandCounts(70), [18, 18, 17, 17]);
  });
});

describe("effectiveDifficulty / sortEasyToHard", () => {
  it("reads difficulty tags when present", () => {
    assert.equal(
      effectiveDifficulty({
        id: "1",
        contest: "MATHEMATICS",
        topic: "Algebra I",
        difficulty: 3,
        answerType: "MULTIPLE_CHOICE",
        stemGroupId: "",
        tagsJson: '["easy"]',
      }),
      1
    );
    assert.equal(
      effectiveDifficulty({
        id: "2",
        contest: "MATHEMATICS",
        topic: "Algebra I",
        difficulty: 2,
        answerType: "MULTIPLE_CHOICE",
        stemGroupId: "",
        tagsJson: '["difficulty:5"]',
      }),
      5
    );
  });

  it("sorts non-decreasing by difficulty", () => {
    const items = makeBank(20);
    const sorted = sortEasyToHard(items, rng(3));
    for (let i = 1; i < sorted.length; i++) {
      assert.ok(
        effectiveDifficulty(sorted[i]) >= effectiveDifficulty(sorted[i - 1])
      );
    }
  });
});

describe("assembleWithDifficultyRamp", () => {
  it("returns up to target count", () => {
    const bank = makeBank(100);
    const out = assembleWithDifficultyRamp(bank, 60, new Set(), {
      rng: rng(42),
    });
    assert.equal(out.length, 60);
  });

  it("is non-decreasing easy → hard", () => {
    const bank: AssemblyProblem[] = [];
    for (let d = 1; d <= 5; d++) {
      for (let i = 0; i < 30; i++) {
        bank.push({
          id: `d${d}-${i}`,
          contest: "NUMBER_SENSE",
          topic: "Arithmetic",
          difficulty: d,
          answerType: "NUMBER",
          stemGroupId: "",
          tagsJson: "[]",
        });
      }
    }
    const out = assembleWithDifficultyRamp(bank, 80, new Set(), {
      rng: rng(7),
    });
    assert.equal(out.length, 80);
    for (let i = 1; i < out.length; i++) {
      assert.ok(
        effectiveDifficulty(out[i]) >= effectiveDifficulty(out[i - 1]),
        `pos ${i}: ${effectiveDifficulty(out[i])} < ${effectiveDifficulty(out[i - 1])}`
      );
    }
    // First fifth easier than last fifth
    const early =
      out.slice(0, 16).reduce((s, p) => s + effectiveDifficulty(p), 0) / 16;
    const late =
      out.slice(64).reduce((s, p) => s + effectiveDifficulty(p), 0) / 16;
    assert.ok(late > early, `late ${late} should be > early ${early}`);
  });

  it("contiguizeStemGroups keeps shared stems together", () => {
    const bank = makeBank(20);
    bank[2].stemGroupId = "g1";
    bank[10].stemGroupId = "g1";
    bank[15].stemGroupId = "g1";
    const contiguous = contiguizeStemGroups(bank);
    const idxs = contiguous
      .map((p, i) => (p.stemGroupId === "g1" ? i : -1))
      .filter((i) => i >= 0);
    assert.equal(idxs.length, 3);
    assert.equal(idxs[1], idxs[0] + 1);
    assert.equal(idxs[2], idxs[1] + 1);
  });
});

describe("matchCalcSection", () => {
  it("classifies topics", () => {
    assert.equal(
      matchCalcSection({
        id: "1",
        contest: "CALCULATOR",
        topic: "Numerical",
        difficulty: 2,
        answerType: "NUMBER",
        stemGroupId: "",
        tagsJson: "[]",
      }),
      "numerical"
    );
    assert.equal(
      matchCalcSection({
        id: "2",
        contest: "CALCULATOR",
        topic: "Stated problems",
        difficulty: 2,
        answerType: "NUMBER",
        stemGroupId: "",
        tagsJson: "[]",
      }),
      "stated"
    );
    assert.equal(
      matchCalcSection({
        id: "3",
        contest: "CALCULATOR",
        topic: "Geometry",
        difficulty: 2,
        answerType: "NUMBER",
        stemGroupId: "",
        tagsJson: "[]",
      }),
      "geometry"
    );
  });
});

describe("assembleMockTest CALCULATOR", () => {
  it("cycles Numerical → Stated → Geometry with 35/21/14 totals", () => {
    const bank: AssemblyProblem[] = [];
    for (const [topic, n] of [
      ["Numerical", 50],
      ["Stated", 40],
      ["Geometry", 30],
    ] as const) {
      for (let i = 0; i < n; i++) {
        bank.push({
          id: `${topic}-${i}`,
          contest: "CALCULATOR",
          topic,
          difficulty: 1 + (i % 5),
          answerType: "NUMBER",
          stemGroupId: "",
          tagsJson: "[]",
        });
      }
    }
    const { problems, meta } = assembleMockTest({
      contest: "CALCULATOR",
      bank,
      targetCount: 70,
      timeLimitSec: 30 * 60,
      rng: rng(99),
    });
    assert.equal(problems.length, 70);
    assert.equal(meta.partial, false);
    assert.ok(meta.sections);
    // 7 cycles × 3 type blocks
    assert.equal(meta.sections!.length, 21);
    // Pattern: N(5), S(3), G(2), N(5), ...
    assert.equal(meta.sections![0].id, "numerical");
    assert.equal(meta.sections![0].count, 5);
    assert.equal(meta.sections![1].id, "stated");
    assert.equal(meta.sections![1].count, 3);
    assert.equal(meta.sections![2].id, "geometry");
    assert.equal(meta.sections![2].count, 2);
    assert.equal(meta.sections![3].id, "numerical");

    const nCount = problems.filter((p) => p.topic === "Numerical").length;
    const sCount = problems.filter((p) => p.topic === "Stated").length;
    const gCount = problems.filter((p) => p.topic === "Geometry").length;
    assert.equal(nCount, 35);
    assert.equal(sCount, 21);
    assert.equal(gCount, 14);

    // Later cycles should trend harder than early ones
    const early = problems.slice(0, 20);
    const late = problems.slice(50, 70);
    const avg = (xs: typeof problems) =>
      xs.reduce((s, p) => s + effectiveDifficulty(p), 0) / xs.length;
    assert.ok(
      avg(late) >= avg(early) - 0.25,
      `late avg ${avg(late)} should be >= early avg ${avg(early)}`
    );
    assert.equal(meta.pendingStart, true);
  });
});

describe("assembleMockTest MATHEMATICS", () => {
  it("prefers full length and sets partial when short", () => {
    const bank = makeBank(20);
    const { problems, meta } = assembleMockTest({
      contest: "MATHEMATICS",
      bank,
      targetCount: 60,
      timeLimitSec: 40 * 60,
      rng: rng(3),
    });
    assert.equal(problems.length, 20);
    assert.equal(meta.partial, true);
    assert.equal(meta.targetCount, 60);
  });
});
