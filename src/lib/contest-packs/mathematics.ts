import type { ContestPack } from "./types";

export const mathematicsPack: ContestPack = {
  id: "MATHEMATICS",
  name: "Mathematics",
  shortName: "Math",
  description:
    "40-minute, 60-question multiple-choice (A–E) exam covering Algebra I through Calculus and Statistics.",
  timeLimitSec: 40 * 60,
  problemCount: 60,
  color: "from-indigo-600 to-blue-600",
  accent: "indigo",
  topics: [
    "Algebra I",
    "Geometry",
    "Algebra II",
    "Pre-calculus",
    "Calculus",
    "Statistics",
    "Director's choice",
  ],
  scoring: {
    correctPoints: 6,
    wrongPoints: -2,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 40 * 60,
    problemCount: 60,
  },
  defaultAnswerType: "MULTIPLE_CHOICE",
  themeId: "indigo",
  mock: { kind: "mc-only", requireMc: true },
  import: {
    filenamePatterns: [
      "^mathematics",
      "^math(?=$|[_\\-\\s.0-9]|ematics)",
    ],
    answerHint:
      "Math: answerType MULTIPLE_CHOICE, choices[5] without A–E prefixes, canonicalAnswer letter only.",
  },
  parseAliases: ["MATH"],
  blurb: "A–E exam — learn and drill",
  enabledByDefault: true,
};
