import type { ContestType } from "@prisma/client";
import { CONTESTS } from "@/lib/contests";

export const MIN_RANK_ATTEMPTS = 3;
export const MIN_PROBLEM_ATTEMPTS = 2;

export function formatPracticeTime(sec: number): string {
  if (sec <= 0) return "0m";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${sec}s`;
}

/** Full contest display name (never abbreviated). */
export function contestLabel(c: ContestType): string {
  return CONTESTS[c]?.name || String(c).replace(/_/g, " ");
}

export function contestDisplayName(c: ContestType): string {
  return contestLabel(c);
}

export function levelFromXp(xp: number): number {
  return Math.max(1, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 50)));
}

export type MasteryBand = "low" | "mid" | "high" | "guru";

export function masteryBand(accuracy: number): MasteryBand {
  if (accuracy < 50) return "low";
  if (accuracy < 75) return "mid";
  if (accuracy < 90) return "high";
  return "guru";
}
