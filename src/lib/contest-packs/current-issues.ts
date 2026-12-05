import type { ContestPack } from "./types";

export const currentIssuesPack: ContestPack = {
  id: "CURRENT_ISSUES",
  name: "Current Issues & Events",
  shortName: "CIE",
  description:
    "60-minute, 40-question A–D current events exam. Official meet also has a required essay (not auto-graded here).",
  timeLimitSec: 60 * 60,
  problemCount: 40,
  color: "from-amber-600 to-orange-600",
  accent: "amber",
  topics: [
    "War & Conflict",
    "International",
    "Domestic",
    "Economics",
    "Science / Technology / Environment",
    "Media, Awards & Deaths",
    "State & Local",
  ],
  scoring: {
    correctPoints: 2,
    wrongPoints: 0,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 60 * 60,
    problemCount: 40,
  },
  defaultAnswerType: "MULTIPLE_CHOICE",
  themeId: "amber",
  mock: { kind: "mc-only", requireMc: true },
  import: {
    filenamePatterns: [
      "^cie(?=$|[_\\-\\s.0-9])",
      "^current[_-]?issues",
      "^currentissues",
    ],
    answerHint:
      "CIE: exactly 40 MULTIPLE_CHOICE items, four choices A–D, canonicalAnswer one letter. Skip the essay prompt after Q40 and essay rubric notes. Do not import the essay as a bank item.",
  },
  parseAliases: ["CIE", "CI_E", "CURRENTISSUES", "CURRENT_ISSUES_AND_EVENTS"],
  blurb: "Current events MC — learn and drill",
  enabledByDefault: false,
};
