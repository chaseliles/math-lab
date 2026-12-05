import type { ContestPack } from "./types";

export const literaryCriticismPack: ContestPack = {
  id: "LITERARY_CRITICISM",
  name: "Literary Criticism",
  shortName: "Lit Crit",
  description:
    "90-minute, 65-question A–E exam: literary terms and history, the year’s reading list, and unseen passages. Essay is official-meet only.",
  timeLimitSec: 90 * 60,
  problemCount: 65,
  color: "from-rose-600 to-pink-700",
  accent: "rose",
  topics: [
    "Literary terms",
    "Literary history",
    "Literary awards",
    "Reading list — fiction",
    "Reading list — drama",
    "Reading list — poetry",
    "Passage analysis",
  ],
  scoring: {
    correctPoints: 1,
    wrongPoints: 0,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 90 * 60,
    problemCount: 65,
    pointsByRange: [
      { from: 1, to: 30, correctPoints: 1 },
      { from: 31, to: 65, correctPoints: 2 },
    ],
  },
  defaultAnswerType: "MULTIPLE_CHOICE",
  themeId: "rose",
  mock: {
    kind: "sections",
    requireMc: true,
    sections: [
      {
        id: "part1",
        label: "Terms and history",
        count: 30,
        topics: ["Literary terms", "Literary history", "Literary awards"],
      },
      {
        id: "part2",
        label: "Reading list",
        count: 20,
        topics: [
          "Reading list — fiction",
          "Reading list — drama",
          "Reading list — poetry",
        ],
      },
      {
        id: "part3",
        label: "Passage analysis",
        count: 15,
        topics: ["Passage analysis"],
      },
    ],
  },
  import: {
    filenamePatterns: [
      "^lit[_-]?crit",
      "^literary[_-]?criticism",
      "^literarycriticism",
    ],
    answerHint:
      "Lit Crit: 65 MULTIPLE_CHOICE A–E, canonicalAnswer one letter. Items 1–30 are 1 point, 31–65 are 2 points. Skip the Part 4 essay prompt. Shared poems/passages are stem groups.",
  },
  parseAliases: ["LITCRIT", "LIT_CRIT", "LITERARYCRITICISM"],
  blurb: "Terms, reading list, passages — learn and drill",
  enabledByDefault: false,
};
