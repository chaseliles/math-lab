import type { ContestPack } from "./types";

export const computerSciencePack: ContestPack = {
  id: "COMPUTER_SCIENCE",
  name: "Computer Science",
  shortName: "CS",
  description:
    "45-minute written exam: 38 multiple-choice Java items plus 2 short free-response. Programming contest is separate.",
  timeLimitSec: 45 * 60,
  problemCount: 40,
  color: "from-sky-600 to-indigo-600",
  accent: "sky",
  topics: [
    "Number systems",
    "Java fundamentals",
    "Strings and Math",
    "Boolean and digital logic",
    "Arrays and collections",
    "OOP and Java internals",
    "Algorithms and recursion",
    "Data structures",
  ],
  scoring: {
    correctPoints: 6,
    wrongPoints: -2,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 45 * 60,
    problemCount: 40,
  },
  defaultAnswerType: "MULTIPLE_CHOICE",
  themeId: "sky",
  mock: {
    kind: "sections",
    requireMc: false,
    sections: [
      {
        id: "first15",
        label: "Prescribed rotation",
        count: 15,
        topics: [
          "Number systems",
          "Java fundamentals",
          "Strings and Math",
          "Boolean and digital logic",
          "Arrays and collections",
        ],
      },
      {
        id: "mixed",
        label: "Mixed CS",
        count: 23,
        topics: [
          "OOP and Java internals",
          "Algorithms and recursion",
          "Data structures",
          "Arrays and collections",
        ],
      },
      {
        id: "free",
        label: "Free response",
        count: 2,
        topics: ["Data structures", "Algorithms and recursion"],
      },
    ],
  },
  import: {
    filenamePatterns: [
      "compsci[_-]?written",
      "computer[_-]?science[_-]?written",
      "cs[_-]?written",
    ],
    answerHint:
      "CS written only (not programming packets). Q1–38 MULTIPLE_CHOICE A–E; Q39–40 NUMBER or TEXT free response. Skip directions and the Java STANDARD CLASSES reference sheet. Keep shared code listings as stem groups.",
  },
  parseAliases: ["CS", "COMPSCI", "CS_WRITTEN", "COMPUTERSCIENCE"],
  blurb: "Java written exam — learn and drill",
  enabledByDefault: false,
};
