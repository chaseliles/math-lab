import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  expandYearToken,
  parseImportFilename,
} from "./import-filename";

describe("expandYearToken", () => {
  it("expands 2-digit years to 20xx", () => {
    assert.equal(expandYearToken("25"), "2025");
    assert.equal(expandYearToken("24"), "2024");
    assert.equal(expandYearToken("00"), "2000");
  });
  it("passes 4-digit years", () => {
    assert.equal(expandYearToken("2025"), "2025");
  });
  it("rejects non-years", () => {
    assert.equal(expandYearToken("A"), null);
    assert.equal(expandYearToken("2"), null);
  });
});

describe("parseImportFilename", () => {
  it("parses NumberSense invitational A", () => {
    const p = parseImportFilename("NumberSense_StudyPacket_A_25.pdf");
    assert.equal(p.contest, "NUMBER_SENSE");
    assert.equal(p.sourceMeet, "Invitational A");
    assert.equal(p.meetCode, "A");
    assert.equal(p.sourceYear, "2025");
    assert.equal(p.confidence, "full");
  });

  it("parses Math invitational B", () => {
    const p = parseImportFilename("Math_StudyPacket_B_25.pdf");
    assert.equal(p.contest, "MATHEMATICS");
    assert.equal(p.sourceMeet, "Invitational B");
    assert.equal(p.sourceYear, "2025");
    assert.equal(p.confidence, "full");
  });

  it("parses CalculatorApp", () => {
    const p = parseImportFilename("CalculatorApp_StudyPacket_A_25.pdf");
    assert.equal(p.contest, "CALCULATOR");
    assert.equal(p.sourceMeet, "Invitational A");
    assert.equal(p.sourceYear, "2025");
    assert.equal(p.confidence, "full");
  });

  it("parses district / regional / state", () => {
    assert.equal(
      parseImportFilename("Math_StudyPacket_D_24.pdf").sourceMeet,
      "District"
    );
    assert.equal(
      parseImportFilename("NumberSense_R_2026.pdf").sourceMeet,
      "Regional"
    );
    assert.equal(
      parseImportFilename("Calc_S_25.pdf").sourceMeet,
      "State"
    );
  });

  it("handles path prefixes and dashes", () => {
    const p = parseImportFilename(
      "C:\\uploads\\Math-StudyPacket-A-25.pdf"
    );
    assert.equal(p.contest, "MATHEMATICS");
    assert.equal(p.meetCode, "A");
    assert.equal(p.sourceYear, "2025");
  });

  it("returns partial when meet missing", () => {
    const p = parseImportFilename("Math_StudyPacket_25.pdf");
    assert.equal(p.contest, "MATHEMATICS");
    assert.equal(p.sourceYear, "2025");
    assert.equal(p.sourceMeet, null);
    assert.equal(p.confidence, "partial");
  });

  it("parses 2026 expansion packets", () => {
    assert.equal(parseImportFilename("Science_SM_A_26.pdf").contest, "SCIENCE");
    assert.equal(
      parseImportFilename("Accounting_SM_A_26.pdf").contest,
      "ACCOUNTING"
    );
    assert.equal(
      parseImportFilename("CompSci_WrittenTest_SM_A_26.pdf").contest,
      "COMPUTER_SCIENCE"
    );
    assert.equal(parseImportFilename("CIE_SM_A_26.pdf").contest, "CURRENT_ISSUES");
    assert.equal(
      parseImportFilename("LitCrit_SM_A_26_Rev1-20.pdf").contest,
      "LITERARY_CRITICISM"
    );
    assert.equal(
      parseImportFilename("Social_Studies_SM_A_26.pdf").contest,
      "SOCIAL_STUDIES"
    );
    assert.equal(parseImportFilename("Spelling_SM_D_26.pdf").contest, "SPELLING");
  });

  it("does not treat CS programming packets as written CS", () => {
    const p = parseImportFilename("CompSci_InvA_2026_Student_Packet_SM.pdf");
    assert.notEqual(p.contest, "COMPUTER_SCIENCE");
  });

  it("returns none for unrelated names", () => {
    const p = parseImportFilename("random-notes.pdf");
    assert.equal(p.confidence, "none");
  });
});
