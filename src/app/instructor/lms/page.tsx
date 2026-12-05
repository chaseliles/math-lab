import Link from "next/link";
import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import {
  ContentWell,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import {
  LmsCapabilityGrid,
  LmsSubnav,
} from "@/components/instructor/LmsStudio";
import { lmsStatusCounts } from "@/lib/lms-roadmap";

export default async function InstructorLmsHubPage() {
  const user = await requireInstructor();
  const { coursesForInstructorWhere } = await import("@/lib/course-access");
  const courseWhere =
    user.role === "ADMIN" ? undefined : coursesForInstructorWhere(user);

  const [courses, modules, lessons, assignments, publishedProblems] =
    await Promise.all([
      prisma.course.count({ where: courseWhere }),
      prisma.module.count({
        where: courseWhere ? { course: courseWhere } : undefined,
      }),
      prisma.lesson.count({
        where: courseWhere
          ? { module: { course: courseWhere } }
          : undefined,
      }),
      prisma.assignment.count({
        where: courseWhere
          ? { OR: [{ course: courseWhere }, { courseId: null }] }
          : undefined,
      }),
      prisma.problemBankItem.count({
        where: {
          status: "PUBLISHED",
          ...(courseWhere ? { course: courseWhere } : {}),
        },
      }),
    ]);

  const counts = lmsStatusCounts();

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Parked · not in main nav"
        title="LMS"
        titleAccent="Blueprint"
        description="Scaffold only — ship focus is contest mocks, train modes, and content bank. These URLs stay for future work; use Content Studio and Students for day-to-day coaching."
        stats={[
          { label: "courses", value: courses, tone: "text-indigo-300" },
          { label: "modules", value: modules, tone: "text-sky-300" },
          { label: "lessons", value: lessons, tone: "text-teal-300" },
          {
            label: "assignments",
            value: assignments,
            tone: "text-violet-300",
          },
          {
            label: "published items",
            value: publishedProblems,
            tone: "text-emerald-300",
          },
        ]}
        actions={
          <HeroActions>
            <HeroActionLink href="/instructor/content" icon="→">
              Content Studio
            </HeroActionLink>
            <HeroActionLink href="/instructor" icon="→">
              Class Dashboard
            </HeroActionLink>
          </HeroActions>
        }
      />

      <LmsSubnav active="hub" />

      <ContentWell className="space-y-6">
        <section className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5">
          <h2 className="text-lg font-bold text-[#fcd34d]">
            Parked — not a current ship target
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-[color:var(--lab-dim)]">
            Full LMS builders (lesson authoring, gradebook, assignment
            pipelines) are{" "}
            <strong>out of scope for now</strong>. Math Lab ships as a{" "}
            <strong>contest practice platform</strong>: problem bank, train
            modes, mocks, progress, and AI tutor. Models under this hub remain
            for a later pass; day-to-day work lives in Content Studio, Students,
            and student Practice.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-[#6ee7b7] ring-1 ring-emerald-400/30">
              {counts.live} live
            </span>
            <span className="rounded-full bg-amber-500/15 px-3 py-1 font-semibold text-[#fcd34d] ring-1 ring-amber-400/30">
              {counts.partial} partial
            </span>
            <span className="rounded-full bg-white/[0.06] px-3 py-1 font-semibold text-[color:var(--lab-dim)] ring-1 ring-white/10">
              {counts.planned} planned
            </span>
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[color:var(--lab-ink)]">
                Capability map
              </h2>
              <p className="text-sm text-[color:var(--lab-dim)]">
                Open a card for the builder shell and gap list.
              </p>
            </div>
          </div>
          <LmsCapabilityGrid />
        </section>

        <section
          id="gradebook"
          className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-5"
        >
          <h2 className="text-lg font-bold text-[color:var(--lab-ink)]">
            Recommended build order
          </h2>
          <ol className="mt-3 space-y-2 text-sm text-[color:var(--lab-dim)]">
            <li>
              <strong className="text-[#c5d4ff]">1. Lessons + activities</strong>{" "}
              — modules under a course; activity blocks that reuse the problem
              bank (watch → short drill → checkpoint).
            </li>
            <li>
              <strong className="text-[#c5d4ff]">2. Assignments</strong> — due
              dates, publish to roster, student Classwork inbox, attempt limits.
            </li>
            <li>
              <strong className="text-[#c5d4ff]">3. Quizzes & tests</strong> —
              assessment kinds on the assignment backbone; lockdown options for
              tests; reuse mock assembly for full exams.
            </li>
            <li>
              <strong className="text-[#c5d4ff]">4. Gradebook</strong> — columns
              from submissions, weights, export.
            </li>
          </ol>
          <p className="mt-3 text-xs text-[color:var(--lab-faint)]">
            Student preview of assigned work will live at{" "}
            <Link
              href="/app/classwork"
              className="font-semibold text-[#c5d4ff] hover:underline"
            >
              /app/classwork
            </Link>
            .
          </p>
        </section>
      </ContentWell>
    </PageShell>
  );
}
