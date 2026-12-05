import Link from "next/link";
import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import {
  LmsBuilderShell,
  LmsSubnav,
} from "@/components/instructor/LmsStudio";

export default async function InstructorAssessmentsPage({
  searchParams,
}: {
  searchParams?: Promise<{ kind?: string }>;
}) {
  const user = await requireInstructor();
  const sp = searchParams ? await searchParams : {};
  const kind =
    sp.kind === "quiz" ? "quiz" : sp.kind === "test" ? "test" : "all";

  const [scoringPacks, contestSessions, assignmentSessions] = await Promise.all([
    prisma.scoringPack.count(),
    prisma.attemptSession.count({
      where: { mode: "CONTEST", status: "SUBMITTED" },
    }),
    prisma.attemptSession.count({
      where: { assignmentId: { not: null }, status: "SUBMITTED" },
    }),
  ]);

  // silence unused if admin vs instructor — still auth-gated
  void user;

  return (
    <PageShell>
      <PageHero
        accent="fullTest"
        badge="Assessments"
        title="Tests"
        titleAccent="& Quizzes"
        description="Formative quizzes and summative tests for the gradebook. Full mock practice already works for students; teacher-scheduled assessments are the missing piece."
        stats={[
          {
            label: "scoring packs",
            value: scoringPacks,
            tone: "text-violet-300",
          },
          {
            label: "contest sessions",
            value: contestSessions,
            tone: "text-fuchsia-300",
          },
          {
            label: "assignment sessions",
            value: assignmentSessions,
            tone: "text-indigo-300",
          },
        ]}
      />

      <LmsSubnav active="assessments" />

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "all", label: "Both", href: "/instructor/lms/assessments" },
            {
              id: "quiz",
              label: "Quizzes",
              href: "/instructor/lms/assessments?kind=quiz",
            },
            {
              id: "test",
              label: "Tests",
              href: "/instructor/lms/assessments?kind=test",
            },
          ] as const
        ).map((t) => (
          <Link
            key={t.id}
            href={t.href}
            className={`lab-pill lab-pill-sm ${
              kind === t.id ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <ContentWell className="space-y-4">
        {(kind === "all" || kind === "quiz") && (
          <LmsBuilderShell
            title="Quiz builder (planned)"
            blurb="Short formative checks: 5–15 items, quick scoring, optional retakes. Can sit alone or as a lesson checkpoint activity."
            steps={[
              {
                n: "1",
                label: "Scope",
                detail: "Topics, length, difficulty band, course/lesson link.",
              },
              {
                n: "2",
                label: "Items",
                detail: "Fixed list or random from published bank.",
              },
              {
                n: "3",
                label: "Feedback",
                detail: "Show solutions after submit, after due, or never.",
              },
              {
                n: "4",
                label: "Schedule",
                detail: "Open window + attempts; publish to Classwork.",
              },
            ]}
            emptyTitle="No quizzes authored yet"
            emptyBody="Quizzes will share infrastructure with assignments (problem sets + sessions) but use quiz policies for length, feedback, and retakes."
            related={[
              {
                href: "/instructor/lms/lessons",
                label: "Lessons",
                body: "Embed a checkpoint quiz as a lesson activity.",
              },
              {
                href: "/instructor/content",
                label: "Problem bank",
                body: "Publish items you want on quizzes.",
              },
              {
                href: "/instructor/lms/assignments",
                label: "Assignments",
                body: "Same backbone; homework vs quiz is policy.",
              },
            ]}
          />
        )}

        {(kind === "all" || kind === "test") && (
          <div className="space-y-4">
            <LmsBuilderShell
              title="Test / exam builder (planned)"
              blurb="Summative assessments for a window of time. You already have student self-serve full mocks; this is the teacher-scheduled version with lockdown and gradebook columns."
              steps={[
                {
                  n: "1",
                  label: "Paper design",
                  detail: "Fixed form or mock-style assembly rules + scoring pack.",
                },
                {
                  n: "2",
                  label: "Window",
                  detail: "Opens / closes; one attempt vs retakes.",
                },
                {
                  n: "3",
                  label: "Lockdown",
                  detail: "Hide tutor/wiki, contest UI, optional calculator policy.",
                },
                {
                  n: "4",
                  label: "Results",
                  detail: "Class board, item analysis, export scores.",
                },
              ]}
              emptyTitle="No teacher-scheduled tests yet"
              emptyBody="Students can still run full mock tests from Practice. Scheduled class tests will appear here and on student Classwork when open."
              related={[
                {
                  href: "/app/practice-tests",
                  label: "Student mock tests",
                  body: "Live full-length practice with official-style scoring.",
                },
                {
                  href: "/instructor/students",
                  label: "Session review",
                  body: "Inspect submitted practice attempts today.",
                },
                {
                  href: "/instructor/lms",
                  label: "LMS overview",
                  body: "Gradebook and build order for assessments.",
                },
              ]}
            />

            <div className="studio-well">
              <h3 className="font-medium text-[color:var(--lab-ink,#f3f5fb)]">
                Partial today: self-serve mocks
              </h3>
              <p className="mt-1 text-sm text-[color:var(--lab-dim,#c8c9ce)]">
                Full mock tests already assemble from the bank, enforce timing,
                and score with contest rules. What’s missing is{" "}
                <strong>you assigning a specific form</strong> to a class with a
                due window and a gradebook entry.
              </p>
              <Link
                href="/app/practice-tests"
                className="lab-pill lab-pill-solid mt-3"
              >
                Open student mock tests
              </Link>
            </div>
          </div>
        )}
      </ContentWell>
    </PageShell>
  );
}
