import assert from "node:assert/strict";
import { recommendFromPerformance } from "./practice-recommend";
import {
  aggregatePerformance,
  type AnswerRow,
} from "./student-performance";

function row(
  partial: {
    correct: boolean;
    topic: string;
    problemId: string;
    contest?: "NUMBER_SENSE" | "MATHEMATICS" | "CALCULATOR";
  }
): AnswerRow {
  const contest = partial.contest || "NUMBER_SENSE";
  return {
    isCorrect: partial.correct,
    problemId: partial.problemId,
    submittedAt: new Date(),
    problem: {
      id: partial.problemId,
      contest,
      topic: partial.topic,
      difficulty: 2,
      promptMd: "q",
    },
  };
}

function many(
  topic: string,
  correct: number,
  wrong: number,
  prefix: string
): AnswerRow[] {
  const out: AnswerRow[] = [];
  for (let i = 0; i < correct; i++)
    out.push(row({ correct: true, topic, problemId: `${prefix}c${i}` }));
  for (let i = 0; i < wrong; i++)
    out.push(row({ correct: false, topic, problemId: `${prefix}w${i}` }));
  return out;
}

// Good at Arithmetic, never did Fractions → should NOT keep pushing Arithmetic
{
  const rows = [
    ...many("Arithmetic", 12, 1, "a"),
    ...many("Fractions & Decimals", 0, 0, "f"), // none
  ];
  // add zero fraction by just not including
  const perf = aggregatePerformance(rows, [], { xp: 100, level: 2 });
  const rec = recommendFromPerformance(perf, {
    contest: "NUMBER_SENSE",
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals", "Percents"],
    },
  });
  assert.ok(
    !rec.topics.includes("Arithmetic") || rec.topics.includes("Fractions & Decimals") || rec.topics.includes("Percents"),
    "should prioritize unpracticed over mastered arithmetic: " + rec.topics.join(",")
  );
  assert.ok(
    rec.topics.includes("Fractions & Decimals") || rec.topics.includes("Percents"),
    "should include unpracticed topics: " + rec.topics.join(",")
  );
  assert.ok(rec.problemCount <= 10, "count capped: " + rec.problemCount);
  assert.ok(rec.difficultyMax <= 3, "easy first: " + rec.difficultyMax);
  console.log("strong-arithmetic →", rec.mode, rec.problemCount, rec.topics, rec.difficultyMin + "-" + rec.difficultyMax);
}

// Cold start → short easy learn
{
  const perf = aggregatePerformance([], [], { xp: 0, level: 1 });
  const rec = recommendFromPerformance(perf, {
    contest: "NUMBER_SENSE",
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals"],
    },
  });
  assert.equal(rec.mode, "LEARN");
  assert.equal(rec.problemCount, 5);
  assert.equal(rec.difficultyMin, 1);
  assert.ok(rec.difficultyMax <= 2);
  console.log("cold →", rec.mode, rec.problemCount, rec.topics);
}

// Weak topic still gets attention but not huge sets
{
  const rows = [
    ...many("Arithmetic", 10, 1, "a"),
    ...many("Fractions & Decimals", 2, 8, "f"),
  ];
  const perf = aggregatePerformance(rows, [], { xp: 50, level: 2 });
  const rec = recommendFromPerformance(perf, {
    contest: "NUMBER_SENSE",
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals", "Percents"],
    },
  });
  assert.ok(rec.topics.includes("Fractions & Decimals"), rec.topics.join(","));
  assert.ok(!rec.topics.includes("Arithmetic") || rec.topics.length > 1, "not only arithmetic");
  assert.ok(rec.problemCount <= 8, "no volume dump: " + rec.problemCount);
  assert.ok(
    rec.mode === "LEARN" || rec.mode === "DRILL",
    "weak topic should not SPEED polish: " + rec.mode
  );
  console.log("weak-fractions →", rec.mode, rec.problemCount, rec.topics);
}

// Two-topic course: one mastered + one hard-weak → still LEARN/DRILL (not polish)
{
  const rows = [
    ...many("Arithmetic", 8, 0, "a"),
    ...many("Fractions & Decimals", 3, 7, "f"),
  ];
  const perf = aggregatePerformance(rows, [], { xp: 100, level: 2 });
  const rec = recommendFromPerformance(perf, {
    contest: "NUMBER_SENSE",
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals"],
    },
  });
  assert.ok(rec.topics.includes("Fractions & Decimals"), rec.topics.join(","));
  assert.ok(
    rec.mode === "LEARN" || rec.mode === "DRILL",
    `two-topic weak must not polish: ${rec.mode} — ${rec.rationale}`
  );
  assert.ok(rec.difficultyMax <= 3, "keep difficulty modest: " + rec.difficultyMax);
  console.log("two-topic-weak →", rec.mode, rec.problemCount, rec.topics, rec.difficultyMin + "-" + rec.difficultyMax);
}

// Truly solid across all topics → short SPEED polish ok
{
  const rows = [
    ...many("Arithmetic", 10, 1, "a"),
    ...many("Fractions & Decimals", 9, 1, "f"),
    ...many("Percents", 8, 1, "p"),
  ];
  const perf = aggregatePerformance(rows, [], { xp: 200, level: 3 });
  const rec = recommendFromPerformance(perf, {
    contest: "NUMBER_SENSE",
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals", "Percents"],
    },
  });
  // Soft spots or stretch — mode may be SPEED when broadly solid
  assert.ok(rec.problemCount <= 10, "polish still capped: " + rec.problemCount);
  console.log("broadly-solid →", rec.mode, rec.problemCount, rec.topics);
}

console.log("practice-recommend tests ok");
