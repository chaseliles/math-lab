import { Prisma, type Prisma as PrismaTypes } from "@prisma/client";
import { prisma } from "@/lib/db";

export type NotificationKind = "feedback" | "shortcut" | "reset" | "draft" | "flag";

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  href: string;
  createdAt: string;
};

export type StaffNotifications = {
  openFeedback: number;
  pendingShortcuts: number;
  pendingResets: number;
  pendingDrafts: number;
  pendingFlags: number;
  /** Shortcuts + drafts + flagged problems waiting in /instructor/approvals */
  pendingApprovals: number;
  /** Sum of actionable counts (for a total bell badge) */
  total: number;
  items: NotificationItem[];
};

export const EMPTY_NOTIFICATIONS: StaffNotifications = {
  openFeedback: 0,
  pendingShortcuts: 0,
  pendingResets: 0,
  pendingDrafts: 0,
  pendingFlags: 0,
  pendingApprovals: 0,
  total: 0,
  items: [],
};

/**
 * Actionable items for instructors/admins: open feedback + pending shortcut drafts.
 * Used for nav badges and the notification bell.
 */
function draftSql(scope: PrismaTypes.ProblemBankItemWhereInput) {
  const course = scope.courseId;
  if (course && typeof course === "object" && "in" in course) {
    const ids = course.in ?? [];
    return ids.length
      ? Prisma.sql`AND courseId IN (${Prisma.join(ids)})`
      : Prisma.sql`AND 0`;
  }
  const idFilter = scope.id;
  if (
    idFilter &&
    typeof idFilter === "object" &&
    "in" in idFilter &&
    (idFilter.in?.length ?? 0) === 0
  ) {
    return Prisma.sql`AND 0`;
  }
  return Prisma.empty;
}

export async function getStaffNotifications(
  user?: { id: string; role: string },
  opts?: { items?: boolean }
): Promise<StaffNotifications> {
  const wantItems = opts?.items !== false;
  const { instructorProblemWhere } = await import("@/lib/course-bank");
  const draftScope = user
    ? await instructorProblemWhere(user)
    : { id: { in: [] as string[] } };
  const draftFilter = draftSql(draftScope);

  const countsPromise = prisma.$queryRaw<
    {
      openFeedback: number | bigint;
      pendingShortcuts: number | bigint;
      pendingResets: number | bigint;
      pendingDrafts: number | bigint;
      pendingFlags: number | bigint;
    }[]
  >(Prisma.sql`
    SELECT
      (SELECT COUNT(*) FROM SiteFeedback WHERE status IN ('OPEN', 'IN_PROGRESS')) AS openFeedback,
      (SELECT COUNT(*) FROM Shortcut WHERE pendingReview = 1) AS pendingShortcuts,
      (SELECT COUNT(*) FROM PasswordResetRequest WHERE status = 'PENDING') AS pendingResets,
      (SELECT COUNT(*) FROM ProblemBankItem WHERE status = 'DRAFT' ${draftFilter}) AS pendingDrafts,
      (SELECT COUNT(*) FROM SiteFeedback WHERE status IN ('OPEN', 'IN_PROGRESS') AND problemId IS NOT NULL) AS pendingFlags
  `);

  const empty = <T,>() => Promise.resolve([] as T[]);
  const [countRows, feedbackRows, shortcutRows, resetRows, draftRows, flagRows] =
    await Promise.all([
      countsPromise,
      wantItems
        ? prisma.siteFeedback.findMany({
            where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
            orderBy: { createdAt: "desc" },
            take: 12,
            select: {
              id: true,
              title: true,
              status: true,
              severity: true,
              createdAt: true,
            },
          })
        : empty<{
            id: string;
            title: string;
            status: string;
            severity: string;
            createdAt: Date;
          }>(),
      wantItems
        ? prisma.shortcut.findMany({
            where: { pendingReview: true },
            orderBy: { createdAt: "desc" },
            take: 12,
            select: {
              id: true,
              title: true,
              sourceQuery: true,
              contest: true,
              createdAt: true,
            },
          })
        : empty<{
            id: string;
            title: string;
            sourceQuery: string;
            contest: string;
            createdAt: Date;
          }>(),
      wantItems
        ? prisma.passwordResetRequest.findMany({
            where: { status: "PENDING" },
            orderBy: { createdAt: "desc" },
            take: 12,
            include: { user: { select: { name: true, username: true } } },
          })
        : empty<{
            id: string;
            userId: string;
            createdAt: Date;
            user: { name: string; username: string };
          }>(),
      wantItems
        ? prisma.problemBankItem.findMany({
            where: { status: "DRAFT", ...draftScope },
            orderBy: { updatedAt: "desc" },
            take: 8,
            select: {
              id: true,
              contest: true,
              topic: true,
              promptMd: true,
              updatedAt: true,
            },
          })
        : empty<{
            id: string;
            contest: string;
            topic: string;
            promptMd: string;
            updatedAt: Date;
          }>(),
      wantItems
        ? prisma.siteFeedback.findMany({
            where: {
              status: { in: ["OPEN", "IN_PROGRESS"] },
              problemId: { not: null },
            },
            orderBy: { createdAt: "desc" },
            take: 8,
            select: {
              id: true,
              title: true,
              severity: true,
              createdAt: true,
            },
          })
        : empty<{
            id: string;
            title: string;
            severity: string;
            createdAt: Date;
          }>(),
    ]);

  const counts = countRows[0];
  const openFeedback = Number(counts?.openFeedback) || 0;
  const pendingShortcuts = Number(counts?.pendingShortcuts) || 0;
  const pendingResets = Number(counts?.pendingResets) || 0;
  const draftProblems = Number(counts?.pendingDrafts) || 0;
  const flaggedProblems = Number(counts?.pendingFlags) || 0;

  const items: NotificationItem[] = [
    ...shortcutRows.map((s) => ({
      id: `shortcut-${s.id}`,
      kind: "shortcut" as const,
      title: stripMath(s.title) || "Shortcut draft",
      detail: s.sourceQuery
        ? `Student search: “${s.sourceQuery}” · needs approval`
        : "Grok draft · needs approval",
      href: "/instructor/approvals",
      createdAt: s.createdAt.toISOString(),
    })),
    ...resetRows.map((r) => ({
      id: `reset-${r.id}`,
      kind: "reset" as const,
      title: `Password reset · ${r.user.name}`,
      detail: r.user.username,
      href: `/instructor/students/${r.userId}`,
      createdAt: r.createdAt.toISOString(),
    })),
    ...draftRows.map((p) => ({
      id: `draft-${p.id}`,
      kind: "draft" as const,
      title: p.topic || "Draft problem",
      detail: `${p.contest.replace(/_/g, " ")} · ${(p.promptMd || "")
        .replace(/\s+/g, " ")
        .slice(0, 80)}`,
      href: "/instructor/approvals",
      createdAt: p.updatedAt.toISOString(),
    })),
    ...flagRows.map((f) => ({
      id: `flag-${f.id}`,
      kind: "flag" as const,
      title: f.title || "Flagged problem",
      detail: `Flagged · ${f.severity}`,
      href: "/instructor/approvals",
      createdAt: f.createdAt.toISOString(),
    })),
    ...feedbackRows.map((f) => ({
      id: `feedback-${f.id}`,
      kind: "feedback" as const,
      title: f.title || "Issue report",
      detail:
        f.status === "OPEN"
          ? `Needs your approval · ${f.severity}`
          : f.status === "IN_PROGRESS"
            ? `Approved for fix · ${f.severity}`
            : `${f.status.replace(/_/g, " ")} · ${f.severity}`,
      href: `/instructor/feedback`,
      createdAt: f.createdAt.toISOString(),
    })),
  ].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const pendingApprovals = pendingShortcuts + draftProblems + flaggedProblems;

  return {
    openFeedback,
    pendingShortcuts,
    pendingResets,
    pendingDrafts: draftProblems,
    pendingFlags: flaggedProblems,
    pendingApprovals,
    total: openFeedback + pendingResets + pendingApprovals,
    items: items.slice(0, 20),
  };
}

function stripMath(s: string) {
  return s
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
