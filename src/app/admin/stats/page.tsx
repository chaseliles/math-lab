import { prisma } from "@/lib/db";
import { Card, Kpi } from "@/components/ui/Card";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";

function pct(n: number, d: number) {
  if (!d) return "—";
  return `${Math.round((n / d) * 100)}%`;
}

export default async function AdminStatsPage() {
  const now = Date.now();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

  const [
    usersTotal,
    studentsActive,
    sessionsDay,
    sessionsWeek,
    sessionsMonth,
    sessionsByContest,
    sessionsByMode,
    submittedWeek,
    openFeedback,
    approvedFeedback,
    publishedProblems,
    draftProblems,
    courses,
    enrollments,
    topStudents,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "STUDENT", active: true } }),
    prisma.attemptSession.count({ where: { startedAt: { gte: dayAgo } } }),
    prisma.attemptSession.count({ where: { startedAt: { gte: weekAgo } } }),
    prisma.attemptSession.count({ where: { startedAt: { gte: monthAgo } } }),
    prisma.attemptSession.groupBy({
      by: ["contest"],
      _count: { _all: true },
      orderBy: { _count: { contest: "desc" } },
    }),
    prisma.attemptSession.groupBy({
      by: ["mode"],
      _count: { _all: true },
      orderBy: { _count: { mode: "desc" } },
    }),
    prisma.attemptSession.findMany({
      where: {
        startedAt: { gte: weekAgo },
        status: "SUBMITTED",
      },
      select: {
        correctCount: true,
        wrongCount: true,
        skipCount: true,
        totalScore: true,
      },
    }),
    prisma.siteFeedback.count({ where: { status: "OPEN" } }),
    prisma.siteFeedback.count({ where: { status: "IN_PROGRESS" } }),
    prisma.problemBankItem.count({ where: { status: "PUBLISHED" } }),
    prisma.problemBankItem.count({ where: { status: "DRAFT" } }),
    prisma.course.count(),
    prisma.enrollment.count(),
    prisma.user.findMany({
      where: { role: "STUDENT", active: true },
      orderBy: { xp: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        username: true,
        xp: true,
        level: true,
        totalCorrect: true,
      },
    }),
  ]);

  let correct = 0;
  let wrong = 0;
  let skip = 0;
  for (const s of submittedWeek) {
    correct += s.correctCount;
    wrong += s.wrongCount;
    skip += s.skipCount;
  }
  const graded = correct + wrong;
  const weekAccuracy = pct(correct, graded);

  const activeStudentsWeek = await prisma.attemptSession.findMany({
    where: { startedAt: { gte: weekAgo } },
    select: { userId: true },
    distinct: ["userId"],
  });

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin · Insights"
        title="School"
        titleAccent="Statistics"
        description="Engagement and content health at a glance — useful for principals and lead coaches."
        stats={[
          { label: "users", value: usersTotal, tone: "text-violet-300" },
          {
            label: "active students 7d",
            value: activeStudentsWeek.length,
            tone: "text-indigo-300",
          },
          {
            label: "sessions 7d",
            value: sessionsWeek,
            tone: "text-sky-300",
          },
          {
            label: "accuracy 7d",
            value: weekAccuracy,
            tone: "text-emerald-300",
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Sessions (24h)" value={sessionsDay} />
        <Kpi label="Sessions (7d)" value={sessionsWeek} />
        <Kpi label="Sessions (30d)" value={sessionsMonth} />
        <Kpi
          label="Active students (7d)"
          value={activeStudentsWeek.length}
          hint={`${studentsActive} active student accounts`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Courses" value={courses} hint={`${enrollments} enrollments`} />
        <Kpi
          label="Published problems"
          value={publishedProblems}
          hint={`${draftProblems} drafts`}
        />
        <Kpi
          label="Open feedback"
          value={openFeedback}
          hint={`${approvedFeedback} approved for fix`}
        />
        <Kpi
          label="Week answers graded"
          value={graded}
          hint={`${correct} correct · ${wrong} wrong · ${skip} skip`}
        />
      </div>

      <ContentWell className="grid gap-3 md:grid-cols-2">
        <Card className="!shadow-none">
          <h2 className="font-bold text-slate-900">Sessions by Contest</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {sessionsByContest.map((row) => (
              <li
                key={row.contest}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
              >
                <span className="font-medium text-slate-800">
                  {row.contest.replace(/_/g, " ")}
                </span>
                <span className="tabular-nums font-semibold text-[var(--lab-ink,#f3f5fb)]">
                  {row._count._all}
                </span>
              </li>
            ))}
            {!sessionsByContest.length && (
              <li className="text-slate-500">No sessions yet.</li>
            )}
          </ul>
        </Card>

        <Card className="!shadow-none">
          <h2 className="font-bold text-slate-900">Sessions by Mode</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {sessionsByMode.map((row) => (
              <li
                key={row.mode}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
              >
                <span className="font-medium text-slate-800">{row.mode}</span>
                <span className="tabular-nums font-semibold">
                  {row._count._all}
                </span>
              </li>
            ))}
            {!sessionsByMode.length && (
              <li className="text-slate-500">No sessions yet.</li>
            )}
          </ul>
        </Card>

        <Card className="!shadow-none md:col-span-2">
          <h2 className="font-bold text-slate-900">Top Students by XP</h2>
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
                <tr>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Level</th>
                  <th className="px-3 py-2">XP</th>
                  <th className="px-3 py-2">Correct (all time)</th>
                </tr>
              </thead>
              <tbody>
                {topStudents.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-3 py-2">
                      <div className="font-medium">{s.name}</div>
                      <div className="text-[11px] text-slate-500">{s.username}</div>
                    </td>
                    <td className="px-3 py-2 tabular-nums">{s.level}</td>
                    <td className="px-3 py-2 tabular-nums font-semibold text-[var(--lab-ink,#f3f5fb)]">
                      {s.xp}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{s.totalCorrect}</td>
                  </tr>
                ))}
                {!topStudents.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-8 text-center text-slate-500"
                    >
                      No students yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </ContentWell>
    </PageShell>
  );
}
