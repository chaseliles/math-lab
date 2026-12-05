import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card, Kpi, LinkCard } from "@/components/ui/Card";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";

export default async function AdminHome() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    users,
    students,
    instructors,
    admins,
    courses,
    enrollments,
    sessions,
    sessionsWeek,
    openFb,
    publishedProblems,
    draftProblems,
    recentAudit,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "INSTRUCTOR" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.course.count(),
    prisma.enrollment.count(),
    prisma.attemptSession.count(),
    prisma.attemptSession.count({ where: { startedAt: { gte: weekAgo } } }),
    prisma.siteFeedback.count({ where: { status: "OPEN" } }),
    prisma.problemBankItem.count({ where: { status: "PUBLISHED" } }),
    prisma.problemBankItem.count({ where: { status: "DRAFT" } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { actor: { select: { name: true, username: true } } },
    }),
  ]);

  const inactiveUsers = await prisma.user.count({ where: { active: false } });

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin"
        title="School"
        titleAccent="Console"
        description="Manage people, courses, and school-wide activity. Day-to-day coaching stays in the instructor console; content import lives in Content Studio."
        stats={[
          { label: "users", value: users, tone: "text-violet-300" },
          { label: "courses", value: courses, tone: "text-indigo-300" },
          { label: "sessions 7d", value: sessionsWeek, tone: "text-sky-300" },
          {
            label: "open issues",
            value: openFb,
            tone: openFb ? "text-amber-300" : "text-emerald-300",
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Students" value={students} hint={`${instructors} coaches · ${admins} admins`} />
        <Kpi label="Courses" value={courses} hint={`${enrollments} enrollments`} />
        <Kpi
          label="Practice sessions"
          value={sessions}
          hint={`${sessionsWeek} in last 7 days`}
        />
        <Kpi
          label="Problem bank"
          value={publishedProblems}
          hint={`${draftProblems} drafts · ${inactiveUsers} inactive users`}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <LinkCard
          href="/admin/users"
          title="Users & Roles"
          body="Create accounts, change roles, enable/disable, and reset passwords with a secure prompt."
        />
        <LinkCard
          href="/admin/courses"
          title="Courses"
          body="School-wide course directory: owners, co-coaches, join codes, and roster sizes."
        />
        <LinkCard
          href="/admin/stats"
          title="Statistics"
          body="Practice volume, active students, contest mix, and recent engagement."
        />
        <LinkCard
          href="/admin/system"
          title="System Config"
          body="Scoring packs, school JSON config, and environment health."
        />
        <LinkCard
          href="/admin/backups"
          title="Backups"
          body="Snapshot and restore dynamic data (problems, users, courses)."
        />
        <LinkCard
          href="/admin/audit"
          title="Audit Log"
          body="Who changed roles, reset passwords, or ran admin actions."
        />
      </div>

      <ContentWell className="grid gap-3 md:grid-cols-2">
        <Card className="!shadow-none">
          <h2 className="font-bold text-slate-900">System Health</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            <li className="flex justify-between gap-2">
              <span>xAI API key</span>
              <strong
                className={
                  process.env.XAI_API_KEY ? "text-emerald-700" : "text-rose-600"
                }
              >
                {process.env.XAI_API_KEY ? "Configured" : "Missing"}
              </strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>Math engine</span>
              <strong className="truncate text-right">
                {process.env.MATH_ENGINE_URL || "Not set"}
              </strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>Database</span>
              <strong>SQLite (local)</strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>Open feedback</span>
              <strong className={openFb ? "text-amber-700" : "text-emerald-700"}>
                {openFb}
              </strong>
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <Link
              href="/instructor"
              className="font-medium underline decoration-white/25 underline-offset-2"
            >
              Instructor console →
            </Link>
            <Link
              href="/instructor/content"
              className="font-medium underline decoration-white/25 underline-offset-2"
            >
              Content Studio →
            </Link>
            <Link
              href="/app"
              className="font-medium underline decoration-white/25 underline-offset-2"
            >
              Student view →
            </Link>
          </div>
        </Card>

        <Card className="!shadow-none">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-slate-900">Recent Admin Actions</h2>
            <Link
              href="/admin/audit"
              className="text-xs font-medium underline decoration-white/25 underline-offset-2"
            >
              Full log
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {recentAudit.map((l) => (
              <li key={l.id} className="flex justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {l.actor?.name || "system"} · {l.action}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {l.target || "—"}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {!recentAudit.length && (
              <li className="py-6 text-center text-slate-500">
                No audit events yet.
              </li>
            )}
          </ul>
        </Card>
      </ContentWell>
    </PageShell>
  );
}
