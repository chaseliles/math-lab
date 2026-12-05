import type { ContestPack } from "./types";

export const spellingPack: ContestPack = {
  id: "SPELLING",
  name: "Spelling & Vocabulary",
  shortName: "Spell",
  description:
    "Part I proofreading and vocabulary plus Part II dictation. 100 scored items, +1 each. Tiebreaker is extra.",
  timeLimitSec: 90 * 60,
  problemCount: 100,
  color: "from-teal-700 to-emerald-800",
  accent: "teal",
  topics: [
    "Proofreading",
    "Vocabulary",
    "Dictation",
    "Tiebreaker",
    "Outside words",
    "Proper names",
    "Diacritics & punctuation",
    "Alternate spellings",
  ],
  scoring: {
    correctPoints: 1,
    wrongPoints: 0,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 90 * 60,
    problemCount: 100,
  },
  defaultAnswerType: "TEXT",
  themeId: "teal",
  mock: {
    kind: "sections",
    requireMc: false,
    sections: [
      { id: "proof", label: "Proofreading", count: 15, topics: ["Proofreading"] },
      { id: "vocab", label: "Vocabulary", count: 15, topics: ["Vocabulary"] },
      { id: "dictation", label: "Dictation", count: 70, topics: ["Dictation"] },
    ],
  },
  import: {
    filenamePatterns: [
      "^spelling",
      "spelling[_-]?(sm|study[_-]?packet)",
      "spelling[_-]?and[_-]?vocab",
    ],
    answerHint:
      "Spelling: Part I Q1–15 TEXT (corrected spelling from a 5-word set), Q16–30 MULTIPLE_CHOICE A–E; Part II 70 TEXT dictation answers. Preserve Unicode, hyphens, apostrophes, required capitals. Comma-separated key cells are all-correct alternates. Do not import WordPower list PDFs as contests. Skip Part III tiebreaker in the default 100-item mock.",
  },
  parseAliases: ["SPELL", "SPELLING_AND_VOCABULARY", "SPELLINGVOCAB"],
  blurb: "Proofreading, vocab, dictation — learn and drill",
  enabledByDefault: false,
};
