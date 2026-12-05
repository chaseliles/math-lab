import type { ContestType } from "@prisma/client";
import { accountingPack } from "./accounting";
import { calculatorPack } from "./calculator";
import { computerSciencePack } from "./computer-science";
import { currentIssuesPack } from "./current-issues";
import { literaryCriticismPack } from "./literary-criticism";
import { mathematicsPack } from "./mathematics";
import { numberSensePack } from "./number-sense";
import { sciencePack } from "./science";
import { socialStudiesPack } from "./social-studies";
import { spellingPack } from "./spelling";
import type { ContestPack } from "./types";

export type {
  ContestPack,
  ContestPackImport,
  ContestPackMock,
  ContestPackMockKind,
  ContestPackMockSection,
  ContestPackScoreRange,
  ContestPackScoring,
  ContestPackThemeId,
} from "./types";

export const PACKS: Record<ContestType, ContestPack> = {
  NUMBER_SENSE: numberSensePack,
  CALCULATOR: calculatorPack,
  MATHEMATICS: mathematicsPack,
  SCIENCE: sciencePack,
  ACCOUNTING: accountingPack,
  COMPUTER_SCIENCE: computerSciencePack,
  CURRENT_ISSUES: currentIssuesPack,
  LITERARY_CRITICISM: literaryCriticismPack,
  SOCIAL_STUDIES: socialStudiesPack,
  SPELLING: spellingPack,
};

export const CONTEST_LIST: ContestPack[] = Object.values(PACKS);

export function contestPack(id: ContestType): ContestPack {
  const pack = PACKS[id];
  if (!pack) {
    throw new Error(`Unknown contest pack: ${id}`);
  }
  return pack;
}

export function parseContest(raw: string | undefined | null): ContestType | null {
  if (!raw) return null;
  const up = raw.toUpperCase().replace(/-/g, "_");
  for (const pack of CONTEST_LIST) {
    if (pack.id === up) return pack.id;
    for (const alias of pack.parseAliases) {
      if (alias.toUpperCase().replace(/-/g, "_") === up) return pack.id;
    }
  }
  return null;
}
