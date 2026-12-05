import assert from "node:assert/strict";
import {
  extractExactFromSolution,
  gradeAnswer,
  parseNumericRange,
  parseNumericToken,
  prepareSolutionMd,
} from "./grade";

async function main() {
  assert.deepEqual(parseNumericRange("31993-35359"), {
    min: 31993,
    max: 35359,
  });
  assert.equal(parseNumericRange("110"), null);
  assert.equal(parseNumericToken("110 feet"), 110);

  {
    const sol =
      "33\\frac{1}{3}\\% of 13890 = 4630. Exact sum 4630. Approx \\approx 4630.";
    assert.equal(extractExactFromSolution(sol), 4630);
  }

  {
    const r = await gradeAnswer({
      answerType: "NUMBER",
      contest: "NUMBER_SENSE",
      student: "33000",
      canonical: "31993-35359",
      solutionMd: "Exact sum 33676. Approx \\approx 33700.",
    });
    assert.equal(r.correct, true);
    assert.equal(r.reason, "within range");
  }

  {
    const r = await gradeAnswer({
      answerType: "NUMBER",
      contest: "NUMBER_SENSE",
      student: "100",
      canonical: "31993-35359",
      solutionMd: "Exact sum 33676.",
    });
    assert.equal(r.correct, false);
    assert.equal(r.reason, "outside range");
  }

  {
    const r = await gradeAnswer({
      answerType: "NUMBER",
      contest: "NUMBER_SENSE",
      student: "33676",
      canonical: "31993-35359",
      solutionMd: "Exact sum 33676.",
    });
    assert.equal(r.correct, true);
  }

  {
    const md = prepareSolutionMd(
      "Exact sum 4630; any integer in [4399-4861] (within 5%)",
      "NUMBER_SENSE"
    );
    assert.ok(md.includes("Exact sum $4630$"));
    assert.ok(!/within/i.test(md));
    assert.ok(!/any integer/i.test(md));
  }

  // Expression: plain fraction vs LaTeX multi-form canonical
  {
    const r = await gradeAnswer({
      answerType: "EXPRESSION",
      contest: "NUMBER_SENSE",
      student: "4/3",
      canonical: "\\frac{4}{3}, 1\\frac{1}{3}",
    });
    assert.equal(r.correct, true, "4/3 should match \\frac{4}{3}");
  }
  {
    const r = await gradeAnswer({
      answerType: "EXPRESSION",
      contest: "NUMBER_SENSE",
      student: "1 1/3",
      canonical: "\\frac{4}{3}, 1\\frac{1}{3}",
    });
    assert.equal(r.correct, true, "mixed 1 1/3 should match");
  }
  {
    const r = await gradeAnswer({
      answerType: "EXPRESSION",
      contest: "NUMBER_SENSE",
      student: "5/3",
      canonical: "\\frac{4}{3}, 1\\frac{1}{3}",
    });
    assert.equal(r.correct, false, "wrong fraction rejected");
  }

  console.log("grade tests ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
