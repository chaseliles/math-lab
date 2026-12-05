import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeTopic } from "./import-topics";

describe("normalizeTopic", () => {
  it("keeps canonical math topics", () => {
    assert.equal(normalizeTopic("MATHEMATICS", "Geometry"), "Geometry");
    assert.equal(normalizeTopic("MATHEMATICS", "algebra ii"), "Algebra II");
  });

  it("keeps packet labels that are not on the canonical list", () => {
    assert.equal(normalizeTopic("SCIENCE", "Biology"), "Biology");
    assert.equal(
      normalizeTopic("SCIENCE", "Directed reading"),
      "Directed reading"
    );
    assert.equal(
      normalizeTopic("ACCOUNTING", "Petty cash"),
      "Petty cash"
    );
  });

  it("does not squash unknown worksheets onto Algebra I", () => {
    assert.equal(
      normalizeTopic("MATHEMATICS", "Word problems — unit rates"),
      "Word problems — unit rates"
    );
  });
});
