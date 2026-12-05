import type { ContestPack } from "./types";

export const calculatorPack: ContestPack = {
  id: "CALCULATOR",
  name: "Calculator Applications",
  shortName: "Calc",
  description:
    "30-minute, 70-problem contest: raw calculations, word problems, and geometry in repeating cycles that get harder — solved with a handheld calculator.",
  timeLimitSec: 30 * 60,
  problemCount: 70,
  color: "from-teal-600 to-cyan-600",
  accent: "teal",
  topics: ["Numerical", "Stated", "Geometry"],
  scoring: {
    correctPoints: 5,
    wrongPoints: -2,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 30 * 60,
    problemCount: 70,
    numberTolerance: 0.0005, // relative ~5e-4; refine per problem
  },
  defaultAnswerType: "NUMBER",
  themeId: "teal",
  mock: { kind: "calc-cycles" },
  import: {
    filenamePatterns: [
      "^calculatorapp(?:lications?)?",
      "^calculator(?:s|applications?)?",
      "^calc(?=$|[_\\-\\s.0-9])",
    ],
    answerHint:
      "Calculator: prefer answerType NUMBER; topic Numerical/Stated/Geometry when clear.",
  },
  parseAliases: ["CALC", "CALCULATOR_APPLICATIONS"],
  blurb: "Handheld calc — learn and drill",
  enabledByDefault: true,
};
