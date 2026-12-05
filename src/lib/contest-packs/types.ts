import type { ContestType } from "@prisma/client";

export type ContestPackMockKind = "flat" | "mc-only" | "sections" | "calc-cycles";

export type ContestPackMockSection = {
  id: string;
  label: string;
  count: number;
  /** Canonical topic names that fill this section. */
  topics: string[];
};

export type ContestPackMock = {
  kind: ContestPackMockKind;
  requireMc?: boolean;
  sections?: ContestPackMockSection[];
};

/** 1-based item numbers on the official form (inclusive). */
export type ContestPackScoreRange = {
  from: number;
  to: number;
  correctPoints: number;
};

export type ContestPackImport = {
  /** RegExp source strings; compiled with the `i` flag at detection time. */
  filenamePatterns: string[];
  answerHint: string;
};

/** Same shape as ScoringRules in src/lib/scoring/index.ts */
export type ContestPackScoring = {
  correctPoints: number;
  wrongPoints: number;
  skipPoints: number;
  skipThroughLastAttempted: boolean;
  timeLimitSec: number;
  problemCount: number;
  numberTolerance?: number;
  pointsByRange?: ContestPackScoreRange[];
};

/** Same union as ThemeId in src/lib/course-settings.ts */
export type ContestPackThemeId =
  | "indigo"
  | "violet"
  | "teal"
  | "cyan"
  | "emerald"
  | "sky"
  | "amber"
  | "rose"
  | "slate";

export type ContestPack = {
  id: ContestType;
  name: string;
  shortName: string;
  description: string;
  timeLimitSec: number;
  problemCount: number;
  color: string;
  accent: string;
  topics: string[];
  scoring: ContestPackScoring;
  defaultAnswerType: "MULTIPLE_CHOICE" | "NUMBER" | "TEXT";
  themeId: ContestPackThemeId;
  mock: ContestPackMock;
  import: ContestPackImport;
  parseAliases: string[];
  /** Student nav one-liner. */
  blurb: string;
  /** New courses enable this contest. Math trio true; expansion packs false until a bank exists. */
  enabledByDefault: boolean;
};
