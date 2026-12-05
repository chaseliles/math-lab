import type { ContestType } from "@prisma/client";
import { PACKS } from "@/lib/contest-packs";

export type ContestMeta = {
  id: ContestType;
  name: string;
  shortName: string;
  description: string;
  timeLimitSec: number;
  problemCount: number;
  color: string;
  accent: string;
  topics: string[];
};

export const CONTESTS: Record<ContestType, ContestMeta> = Object.fromEntries(
  Object.values(PACKS).map((p) => [
    p.id,
    {
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      description: p.description,
      timeLimitSec: p.timeLimitSec,
      problemCount: p.problemCount,
      color: p.color,
      accent: p.accent,
      topics: p.topics,
    } satisfies ContestMeta,
  ])
) as Record<ContestType, ContestMeta>;

export const CONTEST_LIST = Object.values(CONTESTS);

export { parseContest } from "@/lib/contest-packs";

export function contestPath(c: ContestType) {
  return c.toLowerCase().replace(/_/g, "-");
}
