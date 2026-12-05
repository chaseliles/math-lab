import type { ContestType } from "@prisma/client";
import { CONTEST_LIST, parseContest } from "@/lib/contests";

export function parseContestSignups(raw: string | null | undefined): ContestType[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x) => parseContest(String(x)))
      .filter((x): x is ContestType => !!x);
  } catch {
    return [];
  }
}

export function serializeContestSignups(ids: ContestType[]): string {
  return JSON.stringify(ids);
}

/** Course-enabled contests the student actually signed up for. Empty signups = none yet. */
export function signedContestList(
  courseEnabled: ContestType[],
  signups: ContestType[]
): ContestType[] {
  if (!signups.length) return [];
  const allow = new Set(courseEnabled);
  return signups.filter((c) => allow.has(c));
}

/**
 * Signups inside the hosted set. If the coach hosts exactly one event and
 * the student has not picked yet, they are in that event.
 */
export function effectiveSignups(
  hosted: ContestType[],
  signups: ContestType[]
): ContestType[] {
  const picked = signedContestList(hosted, signups);
  if (picked.length) return picked;
  if (hosted.length === 1) return hosted;
  return [];
}

export const CONTEST_SHORT: Record<string, string> = Object.fromEntries(
  CONTEST_LIST.map((c) => [c.id, c.shortName])
);

export function contestSignupLabel(id: string): string {
  return CONTEST_LIST.find((c) => c.id === id)?.name || id.replace(/_/g, " ");
}
