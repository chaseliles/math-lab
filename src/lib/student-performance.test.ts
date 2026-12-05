import assert from "node:assert/strict";
import { aggregatePerformance, type AnswerRow } from "./student-performance";
import { recommendFromPerformance } from "./practice-recommend";

function row(
  partial: Partial<AnswerRow> & {
    correct: boolean;
    contest?: "NUMBER_SENSE" | "MATHEMATICS" | "CALCULATOR";
    topic?: string;
    problemId?: string;
  }
): AnswerRow {
  const contest = partial.contest || "NUMBER_SENSE";
  const topic = partial.topic || "Fractions & Decimals";
  const problemId = partial.problemId || "p1";
  return {
    isCorrect: partial.correct,
    problemId,
    submittedAt: partial.submittedAt ?? new Date(),
    problem: {
      id: problemId,
      contest,
      topic,
      difficulty: 3,
      promptMd: "Sample prompt",
    },
  };
}

function testColdStart() {
  const perf = aggregatePerformance([], [], { xp: 0, level: 1 });
  assert.equal(perf.coldStart, true);
  const rec = recommendFromPerformance(perf, {
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals"],
    },
  });
  assert.equal(rec.mode, "LEARN");
  assert.equal(rec.timeLimitSec, null);
  assert.ok(rec.problemCount >= 5);
}

function testWeakTopic() {
  const rows: AnswerRow[] = [];
  for (let i = 0; i < 10; i++) {
    rows.push(
      row({
        correct: i < 3,
        topic: "Fractions & Decimals",
        problemId: `f${i}`,
      })
    );
  }
  for (let i = 0; i < 8; i++) {
    rows.push(
      row({
        correct: true,
        topic: "Arithmetic",
        problemId: `a${i}`,
      })
    );
  }
  const sessions = [
    {
      id: "s1",
      contest: "NUMBER_SENSE" as const,
      mode: "DRILL" as const,
      totalScore: 10,
      maxPossible: 20,
      submittedAt: new Date(),
    },
  ];
  const perf = aggregatePerformance(rows, sessions, { xp: 100, level: 2 });
  assert.equal(perf.coldStart, false);
  assert.ok(perf.topics.some((t) => t.topic === "Fractions & Decimals"));
  const frac = perf.topics.find((t) => t.topic === "Fractions & Decimals")!;
  assert.ok(frac.accuracy < 50);
  assert.ok(frac.ranked);

  const rec = recommendFromPerformance(perf, {
    contest: "NUMBER_SENSE",
    enabledByContest: {
      NUMBER_SENSE: ["Arithmetic", "Fractions & Decimals"],
    },
  });
  assert.ok(rec.topics.includes("Fractions & Decimals"));
  // Hard-weak topic must not jump to SPEED polish just because coverage is high
  assert.ok(
    rec.mode === "LEARN" || rec.mode === "DRILL",
    `expected LEARN/DRILL for weak fractions, got ${rec.mode}: ${rec.rationale}`
  );
  assert.ok(!rec.topics.includes("Arithmetic") || rec.topics.length > 1);
  assert.ok(rec.problemCount <= 8);
}

function testRanking() {
  const rows: AnswerRow[] = [];
  for (let i = 0; i < 6; i++) {
    rows.push(row({ correct: true, topic: "A", problemId: `a${i}` }));
  }
  for (let i = 0; i < 6; i++) {
    rows.push(row({ correct: i < 2, topic: "B", problemId: `b${i}` }));
  }
  const perf = aggregatePerformance(rows, [], { xp: 0, level: 1 });
  const a = perf.topics.find((t) => t.topic === "A")!;
  const b = perf.topics.find((t) => t.topic === "B")!;
  assert.equal(a.rank, 1);
  assert.equal(b.rank, 2);
}

testColdStart();
testWeakTopic();
testRanking();
console.log("student-performance tests ok");
