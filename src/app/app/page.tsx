import { isNewUser, requireUser } from "@/lib/session";
import { StudentHomeStudio } from "@/components/dashboard/StudentHomeStudio";
import type { StudentHomeTab } from "@/components/dashboard/StudentHomeTabs";
import { buildStudentPerformance } from "@/lib/student-performance";
import { recommendPractice } from "@/lib/practice-recommend";
import { getStudentCourseContext } from "@/lib/course-context";
import { enabledContests } from "@/lib/course-settings";
import { signedContestList } from "@/lib/student-contests";
import { prisma } from "@/lib/db";

export default async function StudentHomePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const user = await requireUser();
  const sp = searchParams ? await searchParams : {};
  const initialTab: StudentHomeTab =
    sp.tab === "progress" || sp.tab === "history" ? sp.tab : "today";
  const [performance, courseCtx, showTour] = await Promise.all([
    buildStudentPerformance(user.id),
    getStudentCourseContext(user.id),
    isNewUser(user.id),
  ]);

  const signed = signedContestList(
    enabledContests(courseCtx.settings),
    courseCtx.signups
  );
  const focus = await recommendPractice(user.id, {
    contest: signed[0],
    perf: performance,
  });

  const courseId = courseCtx.courseId;
  const [newAssignments, nextMeet] = await Promise.all([
    courseId
      ? prisma.assignment.findMany({
          where: {
            courseId,
            publishState: "PUBLISHED",
            sessions: { none: { userId: user.id, status: "SUBMITTED" } },
            ...(signed.length ? { contest: { in: signed } } : {}),
          },
          include: {
            sessions: {
              where: { userId: user.id, status: "IN_PROGRESS" },
              select: { id: true },
              take: 1,
            },
          },
          orderBy: { createdAt: "desc" },
          take: 3,
        })
      : Promise.resolve([]),
    courseId
      ? prisma.meetEvent.findFirst({
          where: { courseId, meetAt: { gte: new Date() } },
          orderBy: { meetAt: "asc" },
        })
      : Promise.resolve(null),
  ]);
  const daysToMeet = nextMeet
    ? Math.max(
        0,
        Math.ceil((nextMeet.meetAt.getTime() - Date.now()) / 86400000)
      )
    : null;

  return (
    <StudentHomeStudio
      displayName={user.name || "Competitor"}
      courseTitle={courseCtx.courseTitle}
      performance={performance}
      focus={focus}
      showTour={showTour}
      signedContests={signed}
      initialTab={initialTab}
      assignments={newAssignments.map((a) => ({
        id: a.id,
        title: a.title,
        contest: a.contest,
        kind: a.kind,
        dueAt: a.dueAt ? a.dueAt.toISOString() : null,
        resumeSessionId: a.sessions[0]?.id ?? null,
      }))}
      nextMeet={
        nextMeet
          ? {
              title: nextMeet.title,
              level: nextMeet.level,
              meetAt: nextMeet.meetAt.toISOString(),
            }
          : null
      }
      daysToMeet={daysToMeet}
    />
  );
}
