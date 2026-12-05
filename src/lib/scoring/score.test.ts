/**
 * Lightweight scoring assertions (run with: npx tsx src/lib/scoring/score.test.ts)
 */
import { DEFAULT_RULES, scoreContest } from "./index";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

// Math: 2 correct, 1 wrong, 1 blank
{
  const r = scoreContest(
    [
      { position: 0, answered: true, isCorrect: true },
      { position: 1, answered: true, isCorrect: false },
      { position: 2, answered: false, isCorrect: null },
      { position: 3, answered: true, isCorrect: true },
    ],
    DEFAULT_RULES.MATHEMATICS
  );
  // 6 - 2 + 0 + 6 = 10
  assert(r.totalScore === 10, `math score expected 10 got ${r.totalScore}`);
  assert(r.correctCount === 2, "math correct");
  assert(r.wrongCount === 1, "math wrong");
}

// Number Sense: attempt through #2, skip #1, blank after
{
  const r = scoreContest(
    [
      { position: 0, answered: true, isCorrect: true },
      { position: 1, answered: false, isCorrect: null },
      { position: 2, answered: true, isCorrect: false },
      { position: 3, answered: false, isCorrect: null },
    ],
    DEFAULT_RULES.NUMBER_SENSE
  );
  // +5, -4 skip, -4 wrong, blank after last = -3
  assert(r.totalScore === -3, `ns score expected -3 got ${r.totalScore}`);
  assert(r.skipCount === 1, "ns skip");
}

// Lit Crit-style bands: 1–30 @ +1, 31–65 @ +2 (0-based positions)
{
  const r = scoreContest(
    [
      { position: 0, answered: true, isCorrect: true },
      { position: 30, answered: true, isCorrect: true },
      { position: 31, answered: true, isCorrect: false },
    ],
    {
      ...DEFAULT_RULES.LITERARY_CRITICISM,
    }
  );
  assert(r.totalScore === 3, `litcrit score expected 3 got ${r.totalScore}`);
  assert(r.maxPossible === 5, `litcrit max expected 5 got ${r.maxPossible}`);
}

console.log("scoring tests passed");
