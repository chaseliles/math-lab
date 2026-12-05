import type { ContestType } from "@prisma/client";
import { prisma } from "@/lib/db";

export type { TeamScoreRow, TeamScorecard } from "@/lib/team-outlook";
export { teamMeetOutlook } from "@/lib/team-outlook";
import type { TeamScorecard, TeamScoreRow } from "@/lib/team-outlook";

export async function ensureVarsityTeam(courseId: string, contest: ContestType) {
  const existing = await prisma.contestTeam.findUnique({
    where: {
      courseId_contest_name: { courseId, contest, name: "Varsity" },
    },
  });
  if (existing) return existing;
  return prisma.contestTeam.create({
    data: { courseId, contest, name: "Varsity" },
  });
}

export async function scoreTeamOnAssignment(
  teamId: string,
  assignmentId: string
): Promise<TeamScorecard | null> {
  const team = await prisma.contestTeam.findUnique({
    where: { id: teamId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
        orderBy: { slot: "asc" },
      },
    },
  });
  if (!team) return null;

  const sessions = await prisma.attemptSession.findMany({
    where: {
      assignmentId,
      status: "SUBMITTED",
      userId: { in: team.members.map((m) => m.userId) },
    },
    orderBy: { submittedAt: "desc" },
  });
  const bestByUser = new Map<string, (typeof sessions)[number]>();
  for (const s of sessions) {
    const prev = bestByUser.get(s.userId);
    if (!prev || s.totalScore > prev.totalScore) bestByUser.set(s.userId, s);
  }

  const rows: TeamScoreRow[] = team.members.map((m) => {
    const s = bestByUser.get(m.userId);
    return {
      userId: m.userId,
      name: m.user.name,
      username: m.user.username,
      slot: m.slot,
      starter: m.slot >= 1 && m.slot <= 4,
      score: s ? s.totalScore : null,
      maxPossible: s ? s.maxPossible : null,
      submittedAt: s?.submittedAt?.toISOString() ?? null,
      sessionId: s?.id ?? null,
    };
  });

  const starters = rows.filter((r) => r.starter);
  const counting = starters
    .filter((r) => r.score != null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const teamScore = counting.reduce((sum, r) => sum + (r.score ?? 0), 0);
  const teamMax = counting.reduce((sum, r) => sum + (r.maxPossible ?? 0), 0);

  return {
    teamId: team.id,
    teamName: team.name,
    contest: team.contest,
    starters,
    alternates: rows.filter((r) => !r.starter),
    teamScore,
    teamMax,
    counting: counting.length,
  };
}

/** Best submitted contest mock per member (no assignment required). */
export async function scoreTeamLatestMocks(
  teamId: string
): Promise<TeamScorecard | null> {
  const team = await prisma.contestTeam.findUnique({
    where: { id: teamId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
        orderBy: { slot: "asc" },
      },
    },
  });
  if (!team) return null;

  const sessions = await prisma.attemptSession.findMany({
    where: {
      contest: team.contest,
      mode: "CONTEST",
      status: "SUBMITTED",
      userId: { in: team.members.map((m) => m.userId) },
    },
    orderBy: { submittedAt: "desc" },
  });
  const bestByUser = new Map<string, (typeof sessions)[number]>();
  for (const s of sessions) {
    const prev = bestByUser.get(s.userId);
    if (!prev || s.totalScore > prev.totalScore) bestByUser.set(s.userId, s);
  }

  const rows: TeamScoreRow[] = team.members.map((m) => {
    const s = bestByUser.get(m.userId);
    return {
      userId: m.userId,
      name: m.user.name,
      username: m.user.username,
      slot: m.slot,
      starter: m.slot >= 1 && m.slot <= 4,
      score: s ? s.totalScore : null,
      maxPossible: s ? s.maxPossible : null,
      submittedAt: s?.submittedAt?.toISOString() ?? null,
      sessionId: s?.id ?? null,
    };
  });

  const starters = rows.filter((r) => r.starter);
  const counting = starters
    .filter((r) => r.score != null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return {
    teamId: team.id,
    teamName: team.name,
    contest: team.contest,
    starters,
    alternates: rows.filter((r) => !r.starter),
    teamScore: counting.reduce((sum, r) => sum + (r.score ?? 0), 0),
    teamMax: counting.reduce((sum, r) => sum + (r.maxPossible ?? 0), 0),
    counting: counting.length,
  };
}
