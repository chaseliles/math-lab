import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { coursesForInstructorWhere } from "@/lib/course-access";
import { Card } from "@/components/ui/Card";
import {
  ContentWell,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import { buildBankReadiness } from "@/lib/bank-readiness";
import { instructorHostedContests } from "@/lib/hosted-contests";

export default async function AnalyticsPage() {
  const user = await requireInstructor();
  const hostedIds = await instructorHostedContests(user);
  const courseWhere = coursesForInstructorWhere(user);
  const courses = await prisma.course.findMany({
    where: courseWhere,
    select: { id: true },
  });
  const courseIds = courses.map((c) => c.id);

  const studentWhere =
    user.role === "ADMIN"
      ? { role: "STUDENT" as const }
      : {
          role: "STUDENT" as const,
          enrollments: { some: { courseId: { in: courseIds } } },
        };

  const sessions = await prisma.attemptSession.findMany({
    where: {
      status: "SUBMITTED",
      contest: { in: hostedIds },
      ...(user.role === "ADMIN"
        ? {}
        : {
            user: {
              enrollments: { some: { courseId: { in: courseIds } } },
            },
          }),
    },
    select: {
      contest: true,
      totalScore: true,
      maxPossible: true,
      submittedAt: true,
      mode: true,
    },
  });

  const byContest = new Map<string, { n: number; score: number; max: number }>();
  const byWeek = new Map<string, number>();
  for (const s of sessions) {
    const cur = byContest.get(s.contest) || { n: 0, score: 0, max: 0 };
    cur.n++;
    cur.score += s.totalScore;
    cur.max += s.maxPossible;
    byContest.set(s.contest, cur);
    if (s.submittedAt) {
      const d = new Date(s.submittedAt);
      const key = `${d.getFullYear()}-W${Math.ceil(
        ((d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / 86400000 + 1) /
          7
      )}`;
      byWeek.set(key, (byWeek.get(key) || 0) + 1);
    }
  }

  const [students, ai, logins, readiness] = await Promise.all([
    prisma.user.count({ where: studentWhere }),
    prisma.usageEvent.count({
      where: {
        action: "ai_tutor",
        ...(user.role === "ADMIN"
          ? {}
          : { user: { enrollments: { some: { courseId: { in: courseIds } } } } }),
      },
    }),
    prisma.usageEvent.count({
      where: {
        action: "login",
        ...(user.role === "ADMIN"
          ? {}
          : { user: { enrollments: { some: { courseId: { in: courseIds } } } } }),
      },
    }),
    buildBankReadiness(
      undefined,
      user.role === "ADMIN" ? "all" : courseIds
    ),
  ]);

  const weekRows = [...byWeek.entries()].slice(-8);

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title="Class"
        titleAccent="Analytics"
        description="Your courses only — not the whole school."
        stats={[
          { label: "students", value: students, tone: "text-indigo-300" },
          { label: "sessions", value: sessions.length, tone: "text-sky-300" },
          { label: "tutor / logins", value: `${ai} / ${logins}`, tone: "text-teal-300" },
        ]}
        actions={
          <HeroActions>
            <HeroActionLink href="/instructor/analytics/items" icon="→">
              Item analysis
            </HeroActionLink>
            <HeroActionLink href="/instructor/assign" icon="→">
              Assignments
            </HeroActionLink>
          </HeroActions>
        }
      />
      <ContentWell className="space-y-4">

        <Card className="!shadow-none">
          <h2 className="font-bold">By contest</h2>
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Contest</th>
                <th>Sessions</th>
                <th>Avg score %</th>
              </tr>
            </thead>
            <tbody>
              {[...byContest.entries()]
                .filter(([contest]) =>
                  !hostedIds.length || hostedIds.some((id) => id === contest)
                )
                .map(([contest, v]) => (
                <tr key={contest} className="border-t border-slate-100">
                  <td className="py-2 font-medium">
                    {contest.replace(/_/g, " ")}
                  </td>
                  <td>{v.n}</td>
                  <td>{v.max ? Math.round((100 * v.score) / v.max) : 0}%</td>
                </tr>
              ))}
              {!byContest.size && (
                <tr>
                  <td colSpan={3} className="py-6 text-slate-500">
                    No submitted sessions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>

        <Card className="!shadow-none">
          <h2 className="font-bold">Recent weeks</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {weekRows.map(([w, n]) => (
              <li key={w} className="flex justify-between">
                <span>{w}</span>
                <span className="tabular-nums">{n} sessions</span>
              </li>
            ))}
            {!weekRows.length ? (
              <li className="text-slate-500">No weekly data yet.</li>
            ) : null}
          </ul>
        </Card>

        <Card className="!shadow-none">
          <h2 className="font-bold">Bank readiness</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {readiness.contests
              .filter((c) =>
                hostedIds.length ? hostedIds.includes(c.contest) : true
              )
              .map((c) => (
              <li key={c.contest} className="flex justify-between">
                <span>{c.name}</span>
                <span className={c.ready ? "text-[#6ee7b7]" : "text-[#fcd34d]"}>
                  {c.eligible}/{c.target}
                  {c.ready ? "" : ` short ${c.shortBy}`}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </ContentWell>
    </PageShell>
  );
}
