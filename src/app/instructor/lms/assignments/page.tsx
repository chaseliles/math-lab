import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import {
  LmsBuilderShell,
  LmsSubnav,
} from "@/components/instructor/LmsStudio";

export default async function InstructorAssignmentsPage() {
  const user = await requireInstructor();
  const { coursesForInstructorWhere } = await import("@/lib/course-access");
  const courseWhere =
    user.role === "ADMIN" ? undefined : coursesForInstructorWhere(user);

  const [assignments, withProblems, sessionsOnAssignments] = await Promise.all([
    prisma.assignment.count({
      where: courseWhere
        ? { OR: [{ course: courseWhere }, { courseId: null }] }
        : undefined,
    }),
    prisma.assignment.count({
      where: {
        problems: { some: {} },
        ...(courseWhere
          ? { OR: [{ course: courseWhere }, { courseId: null }] }
          : {}),
      },
    }),
    prisma.attemptSession.count({
      where: {
        assignmentId: { not: null },
        ...(courseWhere
          ? {
              OR: [
                { assignment: { course: courseWhere } },
                { assignment: { courseId: null } },
              ],
            }
          : {}),
      },
    }),
  ]);

  return (
    <PageShell>
      <PageHero
        accent="drill"
        badge="Classwork"
        title="Assignments"
        titleAccent="To Roster"
        description="Give students required problem sets with due dates — not only optional train sessions. Submissions feed the future gradebook."
        stats={[
          {
            label: "assignments",
            value: assignments,
            tone: "text-sky-300",
          },
          {
            label: "with problems",
            value: withProblems,
            tone: "text-indigo-300",
          },
          {
            label: "linked sessions",
            value: sessionsOnAssignments,
            tone: "text-violet-300",
          },
        ]}
      />

      <LmsSubnav active="assignments" />

      <ContentWell>
        <LmsBuilderShell
          title="Assignment authoring (planned)"
          blurb="The Assignment model already supports course/lesson link, contest, practice mode, topic filter, time limit, scoring pack, random-from-bank, and fixed problem lists. What’s missing is the instructor UI, due dates, and the student Classwork inbox."
          steps={[
            {
              n: "1",
              label: "Create",
              detail: "Title, course, optional lesson, instructions.",
            },
            {
              n: "2",
              label: "Problems",
              detail: "Hand-pick bank items or random rules (count, topics, difficulty).",
            },
            {
              n: "3",
              label: "Rules",
              detail: "Due date, attempts, time limit, late policy, scoring pack.",
            },
            {
              n: "4",
              label: "Publish",
              detail: "Push to roster; track started / submitted / late.",
            },
          ]}
          emptyTitle={
            assignments === 0
              ? "No assignments yet"
              : `${assignments} assignment${assignments === 1 ? "" : "s"} in database`
          }
          emptyBody={
            assignments === 0
              ? "Nothing is assigned to students yet. Free Train and mock tests remain available; required work will appear on this page and on student Classwork."
              : "Assignment rows exist. Wire the editor and publish flow next so coaches can manage them here."
          }
          related={[
            {
              href: "/instructor/content",
              label: "Content Studio",
              body: "Publish clean bank items before assigning them.",
            },
            {
              href: "/instructor/students",
              label: "Students",
              body: "Review practice sessions until assignment grades exist.",
            },
            {
              href: "/app/classwork",
              label: "Student Classwork",
              body: "Where assigned work will show for the roster.",
            },
          ]}
        />

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <h3 className="font-bold text-[color:var(--lab-ink)]">Homework-style</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-[color:var(--lab-dim)]">
              <li>• Untimed or soft timer</li>
              <li>• Multiple attempts allowed</li>
              <li>• Hints / wiki / tutor allowed (policy toggle later)</li>
              <li>• Often linked to a lesson activity</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <h3 className="font-bold text-[color:var(--lab-ink)]">Vs free practice today</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-[color:var(--lab-dim)]">
              <li>• Train hub: student-chosen topics & modes</li>
              <li>• No due date, no required completion</li>
              <li>• No gradebook column</li>
              <li>• Still great for mastery — keep both</li>
            </ul>
          </div>
        </div>
      </ContentWell>
    </PageShell>
  );
}
