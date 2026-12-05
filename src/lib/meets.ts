export const MEET_LEVELS = [
  "InvA",
  "InvB",
  "District",
  "Region",
  "State",
  "Other",
] as const;

export type MeetLevel = (typeof MEET_LEVELS)[number];

export const MEET_LEVEL_LABEL: Record<string, string> = {
  InvA: "Invitational A",
  InvB: "Invitational B",
  District: "District",
  Region: "Region",
  State: "State",
  Other: "Other / scrimmage",
  DUE: "Due",
  MOCK: "Mock",
  DRILL: "Drill",
};

/** Chip colors on the dark stage. */
export const MEET_LEVEL_TONE: Record<string, string> = {
  InvA: "border-white/10 bg-white/[0.06] text-sky-200",
  InvB: "border-white/10 bg-white/[0.06] text-indigo-200",
  District: "border-white/10 bg-white/[0.06] text-teal-200",
  Region: "border-white/10 bg-white/[0.06] text-violet-200",
  State: "border-white/10 bg-white/[0.06] text-amber-200",
  Other: "border-white/10 bg-white/[0.04] text-[color:var(--lab-dim,#c8c9ce)]",
  DUE: "border-white/10 bg-white/[0.06] text-rose-200",
  MOCK: "border-white/10 bg-white/[0.06] text-violet-200",
  DRILL: "border-white/10 bg-white/[0.06] text-indigo-200",
};

export function meetLevelTone(level: string): string {
  return MEET_LEVEL_TONE[level] || MEET_LEVEL_TONE.Other;
}

export function parseMeetLevel(raw: string | null | undefined): MeetLevel {
  const v = String(raw || "").trim();
  if ((MEET_LEVELS as readonly string[]).includes(v)) return v as MeetLevel;
  return "Other";
}

export function currentSeasonYear(d = new Date()): number {
  // The contest season spans fall–spring; Aug–Dec counts as this school year start.
  return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
}

export function seasonYears(around = currentSeasonYear()): number[] {
  return [around + 1, around, around - 1, around - 2, around - 3];
}
