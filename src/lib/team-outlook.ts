import type { ContestType } from "@prisma/client";

export type TeamScoreRow = {
  userId: string;
  name: string;
  username: string;
  slot: number;
  starter: boolean;
  score: number | null;
  maxPossible: number | null;
  submittedAt: string | null;
  sessionId: string | null;
};

export type TeamScorecard = {
  teamId: string;
  teamName: string;
  contest: ContestType;
  starters: TeamScoreRow[];
  alternates: TeamScoreRow[];
  teamScore: number;
  teamMax: number;
  counting: number;
};

export function teamMeetOutlook(
  score: number,
  max: number
): {
  label: string;
  hint: string;
} {
  const pct = max > 0 ? (100 * score) / max : 0;
  if (pct >= 75) {
    return {
      label: "State-caliber pace",
      hint: "This four-score total is in a typical state-meet conversation.",
    };
  }
  if (pct >= 60) {
    return {
      label: "Region pace",
      hint: "On track to be competitive at region if this holds on meet day.",
    };
  }
  if (pct >= 45) {
    return {
      label: "District qualifier pace",
      hint: "In the mix for district — one stronger starter would move this.",
    };
  }
  return {
    label: "Campus / developing",
    hint: "Not yet a district-cut look. Focus the 4th starter and weak topics.",
  };
}
