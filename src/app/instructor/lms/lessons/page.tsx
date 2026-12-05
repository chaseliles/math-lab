import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import {
  LmsBuilderShell,
  LmsSubnav,
} from "@/components/instructor/LmsStudio";

export default async function InstructorLessonsPage() {
  const user = await requireInstructor();
  const { coursesForInstructorWhere } = await import("@/lib/course-access");
  const courseWhere =
    user.role === "ADMIN" ? undefined : coursesForInstructorWhere(user);

  const [modules, lessons, resources] = await Promise.all([
    prisma.module.count({
      where: courseWhere ? { course: courseWhere } : undefined,
    }),
    prisma.lesson.count({
      where: courseWhere
        ? { module: { course: courseWhere } }
        : undefined,
    }),
    prisma.resource.count({
      where: courseWhere
        ? {
            OR: [
              { module: { course: courseWhere } },
              { lesson: { module: { course: courseWhere } } },
            ],
          }
        : undefined,
    }),
  ]);

  return (
    <PageShell>
      <PageHero
        accent="learn"
        badge="Curriculum"
        title="Lessons"
        titleAccent="& Activities"
        description="Build a course path: modules → lessons → activity blocks (read, video, practice, checkpoint). Students complete in order instead of only free practice."
        stats={[
          { label: "modules", value: modules, tone: "text-emerald-300" },
          { label: "lessons", value: lessons, tone: "text-teal-300" },
          { label: "resources", value: resources, tone: "text-sky-300" },
        ]}
      />

      <LmsSubnav active="lessons" />

      <ContentWell>
        <LmsBuilderShell
          title="Lesson builder (planned)"
          blurb="Today students self-train from the contest hubs. This page will own structured teaching: attach shortcuts/videos, embed short drills from the bank, and end with a check-for-understanding activity."
          steps={[
            {
              n: "1",
              label: "Pick course",
              detail: "Choose which class and contest track this module serves.",
            },
            {
              n: "2",
              label: "Modules",
              detail: "Unit containers (e.g. Fractions, Percents) with publish state.",
            },
            {
              n: "3",
              label: "Lesson + activities",
              detail:
                "Ordered blocks: notes, video, formula, practice N, mini-quiz.",
            },
            {
              n: "4",
              label: "Publish",
              detail: "Release to roster; track completion on student Classwork.",
            },
          ]}
          emptyTitle={
            lessons === 0
              ? "No lessons yet"
              : `${lessons} lesson${lessons === 1 ? "" : "s"} in database`
          }
          emptyBody={
            lessons === 0
              ? "Schema is ready (Module → Lesson → Resource) but there is no authoring UI yet. When built, create will land here — not in free Train mode."
              : "Records exist in the database. Open the curriculum builder (next) to edit structure and activities."
          }
          related={[
            {
              href: "/instructor/courses",
              label: "Courses",
              body: "Classes that will own modules and enrollments.",
            },
            {
              href: "/instructor/content",
              label: "Problem bank",
              body: "Source items for practice and checkpoint activities.",
            },
            {
              href: "/app/library",
              label: "Resource library",
              body: "Tips and videos in one place; later attachable as lesson resources.",
            },
          ]}
        />

        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <h3 className="font-bold text-[color:var(--lab-ink)]">Planned activity types</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                t: "Read / notes",
                d: "Markdown lesson body (LaTeX-ready like Content Studio).",
              },
              {
                t: "Watch",
                d: "Video or external link resource on the lesson.",
              },
              {
                t: "Practice set",
                d: "N problems from bank (topic/difficulty filters).",
              },
              {
                t: "Shortcut drill",
                d: "Link mental-math cards before timed practice.",
              },
              {
                t: "Checkpoint quiz",
                d: "Short graded check inside the lesson sequence.",
              },
              {
                t: "Reflection",
                d: "Optional text prompt before unlock of next lesson.",
              },
            ].map((a) => (
              <div
                key={a.t}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
              >
                <p className="text-sm font-semibold text-[color:var(--lab-ink)]">{a.t}</p>
                <p className="mt-0.5 text-xs text-[color:var(--lab-dim)]">{a.d}</p>
              </div>
            ))}
          </div>
        </div>
      </ContentWell>
    </PageShell>
  );
}
