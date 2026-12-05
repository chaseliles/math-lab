import type { ContestPack } from "./types";

export const socialStudiesPack: ContestPack = {
  id: "SOCIAL_STUDIES",
  name: "Social Studies",
  shortName: "SS",
  description:
    "90-minute, 45-question A–D exam in three parts (1/2/3 points). Official meet also has a required essay (not auto-graded here).",
  timeLimitSec: 90 * 60,
  problemCount: 45,
  color: "from-cyan-600 to-blue-700",
  accent: "cyan",
  topics: [
    "General Knowledge",
    "People",
    "Terms",
    "Events",
    "Primary Reading",
    "Supplemental Readings",
  ],
  scoring: {
    correctPoints: 1,
    wrongPoints: 0,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 90 * 60,
    problemCount: 45,
    pointsByRange: [
      { from: 1, to: 20, correctPoints: 1 },
      { from: 21, to: 35, correctPoints: 2 },
      { from: 36, to: 45, correctPoints: 3 },
    ],
  },
  defaultAnswerType: "MULTIPLE_CHOICE",
  themeId: "cyan",
  mock: {
    kind: "sections",
    requireMc: true,
    sections: [
      {
        id: "part1",
        label: "General Knowledge",
        count: 20,
        topics: ["General Knowledge", "People", "Terms", "Events"],
      },
      {
        id: "part2",
        label: "Primary Reading",
        count: 15,
        topics: ["Primary Reading"],
      },
      {
        id: "part3",
        label: "Supplemental Readings",
        count: 10,
        topics: ["Supplemental Readings"],
      },
    ],
  },
  import: {
    filenamePatterns: ["^social[_-]?studies", "^socialstudies"],
    answerHint:
      "Social Studies high school (not A+): 45 MULTIPLE_CHOICE A–D. Part I 1–20, Part II 21–35, Part III 36–45. canonicalAnswer one letter (ignore page citations on the key). Skip the essay prompt after Q45.",
  },
  parseAliases: ["SS", "SOCIALSTUDIES"],
  blurb: "History and civics MC — learn and drill",
  enabledByDefault: false,
};
