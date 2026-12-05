import Link from "next/link";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";

export default async function AdminCoursesPage() {
  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true, username: true } },
      instructors: {
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      _count: { select: { enrollments: true, modules: true, assignments: true } },
    },
  });

  const totalEnrollments = courses.reduce(
    (n, c) => n + c._count.enrollments,
    0
  );
  const coachSeats = courses.reduce((n, c) => n + c.instructors.length, 0);

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin · Classroom"
        title="Courses"
        titleAccent="Directory"
        description="School-wide view of teams, owners, co-coaches, and roster sizes. Day-to-day course setup stays with instructors."
        stats={[
          { label: "courses", value: courses.length, tone: "text-violet-300" },
          {
            label: "enrollments",
            value: totalEnrollments,
            tone: "text-indigo-300",
          },
          {
            label: "coach seats",
            value: coachSeats,
            tone: "text-sky-300",
          },
        ]}
      />

      <div className="studio-well">
        <p className="text-sm text-[var(--lab-dim,#c8c9ce)]">
          Need to change contest colors, topics, or co-coaches? Open the{" "}
          <Link
            href="/instructor/courses"
            className="font-medium text-[var(--lab-ink,#f3f5fb)] underline decoration-white/25 underline-offset-2"
          >
            instructor Courses
          </Link>{" "}
          page (admins have full access there too).
        </p>
      </div>

      <ContentWell>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/8 text-[11px] font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
              <tr>
                <th className="px-3 py-2.5">Course</th>
                <th className="px-3 py-2.5">Owner</th>
                <th className="px-3 py-2.5">Coaches</th>
                <th className="px-3 py-2.5">Roster</th>
                <th className="px-3 py-2.5">Join code</th>
                <th className="px-3 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => {
                const coachNames = c.instructors
                  .map((i) => i.user.name)
                  .filter((n) => n !== c.owner.name);
                return (
                  <tr
                    key={c.id}
                    className="border-t border-white/8 hover:bg-white/[0.04]"
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{c.title}</div>
                      {c.description ? (
                        <div className="line-clamp-1 text-[11px] text-slate-500">
                          {c.description}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800">
                        {c.owner.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {c.owner.username}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {coachNames.length ? coachNames.join(", ") : "—"}
                      <div className="text-[10px] text-slate-400">
                        {c.instructors.length} staff row
                        {c.instructors.length === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-800">
                      {c._count.enrollments}
                      <div className="text-[10px] text-slate-400">
                        {c._count.modules} modules · {c._count.assignments}{" "}
                        assignments
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-semibold">
                        {c.joinCode}
                      </code>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
              {!courses.length && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-10 text-center text-sm text-slate-500"
                  >
                    No courses yet. Instructors create them from Courses.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ContentWell>
    </PageShell>
  );
}
