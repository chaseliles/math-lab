import Link from "next/link";
import { notFound } from "next/navigation";
import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { assertCanManageCourse } from "@/lib/course-access";
import { scoreTeamOnAssignment, teamMeetOutlook } from "@/lib/teams";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";

export default async function AssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireInstructor();
  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      course: {
        include: {
          enrollments: {
            include: { user: { select: { id: true, name: true, username: true } } },
          },
        },
      },
      problems: true,
      sessions: {
        where: { status: "SUBMITTED" },
        orderBy: { submittedAt: "desc" },
      },
    },
  });
  if (!assignment?.courseId || !assignment.course) notFound();
  await assertCanManageCourse(user, assignment.courseId);

  const teams = await prisma.contestTeam.findMany({
    where: { courseId: assignment.courseId, contest: assignment.contest },
  });
  const scorecards = await Promise.all(
    teams.map((t) => scoreTeamOnAssignment(t.id, assignment.id))
  );

  const bestByUser = new Map<string, (typeof assignment.sessions)[number]>();
  for (const s of assignment.sessions) {
    const prev = bestByUser.get(s.userId);
    if (!prev || s.totalScore > prev.totalScore) bestByUser.set(s.userId, s);
  }

  const roster = assignment.course.enrollments.map((e) => {
    const s = bestByUser.get(e.userId);
    return {
      ...e.user,
      session: s || null,
    };
  });
  const done = roster.filter((r) => r.session).length;

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge={assignment.course.title}
        title={assignment.title}
        titleAccent={assignment.kind}
        description={`${assignment.contest.replace(/_/g, " ")} · ${assignment.problemCount} items${
          assignment.dueAt ? ` · due ${assignment.dueAt.toLocaleString()}` : ""
        }`}
        stats={[
          { label: "done", value: `${done}/${roster.length}`, tone: "text-emerald-300" },
          {
            label: "items",
            value: assignment.problems.length || assignment.problemCount,
            tone: "text-indigo-300",
          },
        ]}
      />

      <ContentWell className="space-y-6">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link
            href={`/instructor/analytics/items?assignmentId=${assignment.id}`}
            className="lab-pill lab-pill-sm lab-pill-solid"
          >
            Item analysis
          </Link>
          <Link
            href="/instructor/assign"
            className="lab-pill lab-pill-sm lab-pill-ghost"
          >
            All assignments
          </Link>
        </div>

        <section>
          <h2 className="mb-2 font-bold">Completion</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Student</th>
                <th>Status</th>
                <th>Score</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((r) => (
                <tr key={r.id} className="border-t border-white/[0.06]">
                  <td className="py-2">
                    <Link
                      href={`/instructor/students/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.name}
                    </Link>
                    <div className="text-xs text-slate-500">{r.username}</div>
                  </td>
                  <td>{r.session ? "Submitted" : "Not started"}</td>
                  <td>
                    {r.session
                      ? `${r.session.totalScore} / ${r.session.maxPossible}`
                      : "—"}
                  </td>
                  <td className="text-slate-500">
                    {r.session?.submittedAt
                      ? r.session.submittedAt.toLocaleString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {scorecards.filter(Boolean).length ? (
          <section>
            <h2 className="mb-2 font-bold">Team of 4</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {scorecards.map((card) =>
                card ? (
                  <div
                    key={card.teamId}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <strong>{card.teamName}</strong>
                      <span className="text-lg font-bold tabular-nums">
                        {card.teamScore}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {card.counting} starter scores counted
                      {" · "}
                      {teamMeetOutlook(card.teamScore, card.teamMax).label}
                    </p>
                    <ul className="mt-2 space-y-1 text-sm">
                      {card.starters.map((s) => (
                        <li key={s.userId} className="flex justify-between">
                          <span>
                            {s.slot}. {s.name}
                          </span>
                          <span className="tabular-nums">
                            {s.score == null ? "—" : s.score}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null
              )}
            </div>
          </section>
        ) : (
          <p className="text-sm text-slate-500">
            Set a varsity lineup under{" "}
            <Link href="/instructor/season" className="font-semibold text-indigo-700">
              Season
            </Link>{" "}
            to see a 4-score team total.
          </p>
        )}
      </ContentWell>
    </PageShell>
  );
}
