import Link from "next/link";
import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { coursesForInstructorWhere } from "@/lib/course-access";
import {
  ContentWell,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";

export default async function AssignmentBoardPage() {
  const user = await requireInstructor();
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    include: {
      enrollments: {
        include: { user: { select: { id: true, name: true, username: true } } },
        orderBy: { user: { name: "asc" } },
      },
      assignments: {
        where: { publishState: "PUBLISHED" },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
        include: {
          sessions: {
            where: { status: "SUBMITTED" },
            select: {
              userId: true,
              totalScore: true,
              maxPossible: true,
              submittedAt: true,
            },
          },
        },
      },
    },
    orderBy: { title: "asc" },
  });

  const published = courses.flatMap((c) => c.assignments);
  const roster = new Map<string, { name: string; username: string }>();
  for (const c of courses) {
    for (const e of c.enrollments) {
      roster.set(e.user.id, { name: e.user.name, username: e.user.username });
    }
  }

  const students = [...roster.entries()].sort((a, b) =>
    (a[1].name || a[1].username).localeCompare(b[1].name || b[1].username)
  );

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title="Assignment"
        titleAccent="Board"
        description="Who has submitted each published assignment. Open a title for scores and team-of-4."
        stats={[
          { label: "open", value: published.length, tone: "text-emerald-300" },
          { label: "students", value: students.length, tone: "text-indigo-300" },
        ]}
        actions={
          <HeroActions>
            <HeroActionLink href="/instructor/assign" icon="→">
              Assign work
            </HeroActionLink>
            <HeroActionLink href="/instructor/students" icon="→">
              Roster
            </HeroActionLink>
          </HeroActions>
        }
      />
      <ContentWell>
        {!published.length ? (
          <p className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-[color:var(--lab-dim)]">
            Nothing published yet. Assign a mock or drill first.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="bg-white/[0.04] text-xs uppercase text-[color:var(--lab-faint)]">
                <tr>
                  <th className="sticky left-0 bg-[#12121a] px-3 py-2">Student</th>
                  {published.map((a) => (
                    <th key={a.id} className="px-3 py-2 font-semibold">
                      <Link
                        href={`/instructor/assign/${a.id}`}
                        className="text-[#c5d4ff] hover:underline"
                      >
                        {a.title}
                      </Link>
                      <span className="mt-0.5 block font-normal normal-case text-[color:var(--lab-faint)]">
                        {a.kind.toLowerCase()}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map(([id, s]) => (
                  <tr key={id} className="border-t border-white/[0.06]">
                    <td className="sticky left-0 bg-[#0b0b10] px-3 py-2">
                      <Link
                        href={`/instructor/students/${id}`}
                        className="font-medium hover:underline"
                      >
                        {s.name}
                      </Link>
                    </td>
                    {published.map((a) => {
                      const hit = a.sessions.find((x) => x.userId === id);
                      return (
                        <td key={a.id} className="px-3 py-2 tabular-nums">
                          {hit ? (
                            <span className="font-semibold text-[#6ee7b7]">
                              {hit.totalScore}/{hit.maxPossible}
                            </span>
                          ) : (
                            <span className="text-[color:var(--lab-faint)]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {!students.length ? (
                  <tr>
                    <td
                      colSpan={published.length + 1}
                      className="px-3 py-6 text-[color:var(--lab-dim)]"
                    >
                      No students enrolled yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </ContentWell>
    </PageShell>
  );
}
