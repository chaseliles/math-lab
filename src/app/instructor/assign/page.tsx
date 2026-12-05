import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { coursesForInstructorWhere } from "@/lib/course-access";
import { seasonYears } from "@/lib/meets";
import { buildBankReadiness } from "@/lib/bank-readiness";
import { AssignStudioClient } from "./AssignStudioClient";
import { instructorHostedMetas } from "@/lib/hosted-contests";

export default async function AssignPage() {
  const user = await requireInstructor();
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    orderBy: { title: "asc" },
    select: { id: true, title: true },
  });
  const courseIds = courses.map((c) => c.id);
  const hosted = await instructorHostedMetas(user);
  const [assignments, topicRows, readiness] = await Promise.all([
    courseIds.length
      ? prisma.assignment.findMany({
          where: { courseId: { in: courseIds } },
          include: {
            course: { select: { title: true } },
            _count: { select: { sessions: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 40,
        })
      : Promise.resolve([]),
    prisma.problemBankItem.findMany({
      where: {
        status: "PUBLISHED",
        topic: { not: "" },
        courseId: { in: courseIds.length ? courseIds : ["__none__"] },
      },
      select: { contest: true, topic: true },
      distinct: ["contest", "topic"],
    }),
    buildBankReadiness(undefined, courseIds),
  ]);

  return (
    <AssignStudioClient
      courses={courses}
      hosted={hosted}
      topics={topicRows.map((t) => `${t.contest}::${t.topic}`)}
      years={seasonYears()}
      assignments={assignments.map((a) => ({
        id: a.id,
        title: a.title,
        kind: a.kind,
        publishState: a.publishState,
        contest: a.contest,
        dueAt: a.dueAt ? a.dueAt.toISOString() : null,
        courseTitle: a.course?.title || "—",
        sessions: a._count.sessions,
      }))}
      readiness={readiness.contests
        .filter((c) => hosted.some((h) => h.id === c.contest))
        .map((c) => ({
          contest: c.contest,
          name: c.name,
          eligible: c.eligible,
          target: c.target,
          ready: c.ready,
          wikiPct: c.wikiPct,
          drafts: c.drafts,
          shortBy: c.shortBy,
        }))}
    />
  );
}
