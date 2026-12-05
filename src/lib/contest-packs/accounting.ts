import type { ContestPack } from "./types";

export const accountingPack: ContestPack = {
  id: "ACCOUNTING",
  name: "Accounting",
  shortName: "Acct",
  description:
    "60-minute, 80-item objective contest: debit/credit, T-accounts, worksheets, statements, and theory.",
  timeLimitSec: 60 * 60,
  problemCount: 80,
  color: "from-slate-600 to-slate-800",
  accent: "slate",
  topics: [
    "Terminology & theory",
    "Account classification",
    "Journalizing & posting",
    "Worksheet",
    "Financial statements",
    "Merchandising",
    "Cash control",
    "Payroll",
  ],
  scoring: {
    correctPoints: 5,
    wrongPoints: 0,
    skipPoints: 0,
    skipThroughLastAttempted: false,
    timeLimitSec: 60 * 60,
    problemCount: 80,
  },
  defaultAnswerType: "TEXT",
  themeId: "slate",
  mock: { kind: "flat", requireMc: false },
  import: {
    filenamePatterns: ["^accounting", "^acct(?=$|[_\\-\\s.0-9])"],
    answerHint:
      "Accounting: exactly 80 items, mixed TEXT (DR/CR, True/False), MULTIPLE_CHOICE (letters), and NUMBER (dollars). canonicalAnswer as DR/CR, True/False, a letter, or a signed amount without $. Do not force A–E on every item. Skip cover and KEY chrome.",
  },
  parseAliases: ["ACCT"],
  blurb: "Debits, statements, theory — learn and drill",
  enabledByDefault: false,
};
