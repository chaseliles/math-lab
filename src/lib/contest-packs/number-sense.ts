import type { ContestPack } from "./types";

export const numberSensePack: ContestPack = {
  id: "NUMBER_SENSE",
  name: "Number Sense",
  shortName: "NS",
  description:
    "10-minute, 80-question mental math contest. Master shortcuts and speed without calculators or scratch work.",
  timeLimitSec: 10 * 60,
  problemCount: 80,
  color: "from-violet-600 to-indigo-600",
  accent: "violet",
  topics: [
    "Arithmetic",
    "Fractions & Decimals",
    "Percents",
    "Exponents & Roots",
    "Algebra shortcuts",
    "Geometry shortcuts",
    "Sequences",
    "Number theory",
  ],
  scoring: {
    correctPoints: 5,
    wrongPoints: -4,
    skipPoints: -4,
    skipThroughLastAttempted: true,
    timeLimitSec: 10 * 60,
    problemCount: 80,
  },
  defaultAnswerType: "NUMBER",
  themeId: "violet",
  mock: { kind: "flat" },
  import: {
    filenamePatterns: [
      "^number[_-]?sense",
      "^numbersense",
      "^ns(?=$|[_\\-\\s.0-9])",
    ],
    answerHint:
      "Number Sense: answerType NUMBER or TEXT; mental math only.",
  },
  parseAliases: ["NS"],
  blurb: "Mental math — learn and drill",
  enabledByDefault: true,
};
