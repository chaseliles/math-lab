import type { ContestPack } from "./types";

export const sciencePack: ContestPack = {
  id: "SCIENCE",
  name: "Science",
  shortName: "Sci",
  description:
    "2-hour, 60-question A–E exam in three equal thirds: Biology, Chemistry, and Physics.",
  timeLimitSec: 2 * 60 * 60,
  problemCount: 60,
  color: "from-emerald-600 to-teal-600",
  accent: "emerald",
  topics: ["Biology", "Chemistry", "Physics"],
  scoring: {
    correctPoints: 6,
    wrongPoints: -2,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 2 * 60 * 60,
    problemCount: 60,
  },
  defaultAnswerType: "MULTIPLE_CHOICE",
  themeId: "emerald",
  mock: {
    kind: "sections",
    requireMc: true,
    sections: [
      { id: "biology", label: "Biology", count: 20, topics: ["Biology"] },
      { id: "chemistry", label: "Chemistry", count: 20, topics: ["Chemistry"] },
      { id: "physics", label: "Physics", count: 20, topics: ["Physics"] },
    ],
  },
  import: {
    filenamePatterns: [
      "^science[_-]?(sm|studypacket)",
      "^science(?=$|[_\\-\\s.0-9])",
    ],
    answerHint:
      "Science: 60 MC in B01–B20 / C01–C20 / P01–P20. answerType MULTIPLE_CHOICE, choices A–E (physics may add F), canonicalAnswer one letter. topic Biology/Chemistry/Physics from the prefix. Skip directions, reference sheets, and solution pages.",
  },
  parseAliases: ["SCI"],
  blurb: "Biology, chemistry, physics — learn and drill",
  enabledByDefault: false,
};
