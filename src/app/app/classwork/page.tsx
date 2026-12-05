import Link from "next/link";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import { getStudentCourseContext } from "@/lib/course-context";
import { enabledContests } from "@/lib/course-settings";
import { signedContestList } from "@/lib/student-contests";
import { StartPracticeButton } from "@/components/contest/StartPracticeButton";
import { ClassworkCalendar } from "./ClassworkCalendar";
import type { SeasonCalEvent } from "@/components/season/SeasonCalendar";

export default async function StudentClassworkPage() {
  const user = await requireUser();
  const { courseTitle, settings, signups } = await getStudentCourseContext(
    user.id
  );
  const signed = signedContestList(enabledContests(settings), signups);

  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.id },
    include: { course: { select: { id: true, title: true } } },
  });
  const courseIds = enrollments.map((e) => e.courseId);

  const assignments = courseIds.length
    ? await prisma.assignment.findMany({
        where: {
          courseId: { in: courseIds },
          publishState: "PUBLISHED",
          ...(signed.length ? { contest: { in: signed } } : {}),
        },
        include: {
          course: { select: { title: true } },
          sessions: {
            where: { userId: user.id },
            orderBy: { submittedAt: "desc" },
          },
        },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      })
    : [];

  const meets = courseIds.length
    ? await prisma.meetEvent.findMany({
        where: { courseId: { in: courseIds } },
        orderBy: { meetAt: "asc" },
      })
    : [];
  const nextMeets = meets.filter((m) => m.meetAt.getTime() >= Date.now());

  return (
    <PageShell>
      <PageHero
        accent="student"
        badge={courseTitle ? `Classwork · ${courseTitle}` : "Classwork"}
        title="Coach"
        titleAccent="Picks"
        description="Assigned mocks and drills, plus the season calendar. Free practice stays under Contests and Mock tests."
        stats={[
          {
            label: "open",
            value: assignments.length,
            tone: "text-indigo-300",
          },
          {
            label: "upcoming meets",
            value: nextMeets.length,
            tone: "text-teal-300",
          },
        ]}
      />

      <ContentWell className="space-y-4">
        <ClassworkCalendar
          events={[
            ...meets.map(
              (m): SeasonCalEvent => ({
                id: `meet-${m.id}`,
                title: m.title,
                at: m.meetAt.toISOString(),
                kind: m.level,
                subtitle: m.level,
              })
            ),
            ...assignments
              .filter((a) => a.dueAt)
              .map(
                (a): SeasonCalEvent => ({
                  id: `due-${a.id}`,
                  title: a.title,
                  at: a.dueAt!.toISOString(),
                  kind: a.kind === "MOCK" ? "MOCK" : "DUE",
                  subtitle: a.course?.title || "Assignment",
                })
              ),
          ]}
        />

        {assignments.map((a) => {
          const submitted = a.sessions.find((s) => s.status === "SUBMITTED");
          const inProgress = a.sessions.find((s) => s.status === "IN_PROGRESS");
          const overdue =
            a.dueAt && !submitted && a.dueAt.getTime() < Date.now();
          return (
            <article
              key={a.id}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {a.course?.title} · {a.kind} ·{" "}
                    {a.contest.replace(/_/g, " ")}
                  </p>
                  <h2 className="text-lg font-medium">{a.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {a.problemCount} problems
                    {a.dueAt
                      ? ` · due ${a.dueAt.toLocaleString()}`
                      : ""}
                    {overdue ? " · overdue" : ""}
                  </p>
                  {submitted ? (
                    <p className="mt-1 text-sm font-medium text-emerald-200">
                      Submitted {submitted.totalScore} / {submitted.maxPossible}
                    </p>
                  ) : inProgress ? (
                    <p className="mt-1 text-sm text-amber-100">In progress</p>
                  ) : (
                    <p className="mt-1 text-sm text-slate-500">Not started</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  {inProgress ? (
                    <Link
                      href={`/app/session/${inProgress.id}`}
                      className="lab-pill lab-pill-solid"
                    >
                      Resume
                    </Link>
                  ) : (
                    <StartPracticeButton
                      contest={a.contest}
                      mode={a.kind === "MOCK" ? "CONTEST" : "DRILL"}
                      assignmentId={a.id}
                      label={submitted ? "Retake" : "Start"}
                    />
                  )}
                  {submitted ? (
                    <Link
                      href={`/app/session/${submitted.id}`}
                      className="text-xs font-medium underline decoration-white/25 underline-offset-2"
                    >
                      Review
                    </Link>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}

        {!assignments.length ? (
          <div className="rounded-xl border border-dashed border-white/15 p-6 text-sm text-[var(--lab-dim,#c8c9ce)]">
            Nothing assigned right now. Keep training from{" "}
            <Link href="/app/contests" className="font-medium text-[var(--lab-ink,#f3f5fb)] underline decoration-white/25 underline-offset-2">
              Contests
            </Link>{" "}
            or{" "}
            <Link
              href="/app/practice-tests"
              className="font-medium text-[var(--lab-ink,#f3f5fb)] underline decoration-white/25 underline-offset-2"
            >
              Mock tests
            </Link>
            .
            {enrollments.length === 0 ? (
              <p className="mt-2">
                You’re not enrolled yet — add a join code under{" "}
                <Link href="/app/account" className="font-medium text-[var(--lab-ink,#f3f5fb)] underline decoration-white/25 underline-offset-2">
                  Account
                </Link>
                .
              </p>
            ) : null}
          </div>
        ) : null}
      </ContentWell>
    </PageShell>
  );
}
