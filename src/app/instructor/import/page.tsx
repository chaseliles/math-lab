import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { listAccessibleCourseIds } from "@/lib/course-access";
import {
  dedupeImportJobsForDisplay,
  syncImportJobStatusesFromProblems,
} from "@/lib/import-job-status";
import { safeJsonParse } from "@/lib/utils";
import { ImportPageClient, type PriorImportPacket } from "./ImportPageClient";
import { instructorHostedMetas } from "@/lib/hosted-contests";
import { coursesForInstructorWhere } from "@/lib/course-access";

export default async function ImportPage() {
  const user = await requireInstructor();
  const [courseIds, hosted, courses] = await Promise.all([
    listAccessibleCourseIds(user),
    instructorHostedMetas(user),
    prisma.course.findMany({
      where: coursesForInstructorWhere(user),
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);
  await syncImportJobStatusesFromProblems();

  const jobWhere =
    courseIds === "all"
      ? {}
      : {
          OR: [
            { userId: user.id },
            { courseId: { in: courseIds.length ? courseIds : ["__none__"] } },
          ],
        };

  const jobs = await prisma.importJob.findMany({
    where: jobWhere,
    orderBy: { createdAt: "desc" },
    take: 150,
    select: {
      id: true,
      fileName: true,
      contest: true,
      status: true,
      sourceMeet: true,
      sourceYear: true,
      createdAt: true,
      errorMessage: true,
      draftsJson: true,
      user: { select: { name: true, username: true } },
    },
  });

  const mapped = jobs.map((u) => {
    const drafts = safeJsonParse<unknown[]>(u.draftsJson, []);
    return {
      id: u.id,
      fileName: u.fileName,
      contest: u.contest,
      status: u.status,
      sourceMeet: u.sourceMeet,
      sourceYear: u.sourceYear,
      createdAt: u.createdAt.toISOString(),
      errorMessage: u.errorMessage,
      uploader: u.user?.name || u.user?.username || "—",
      draftCount: Array.isArray(drafts) ? drafts.length : 0,
    };
  });

  const priorPackets: PriorImportPacket[] =
    dedupeImportJobsForDisplay(mapped).map((row) => {
      // Preserve draftCount from the newest job in the group
      const newest = mapped.find((m) => m.id === row.id);
      return {
        ...row,
        draftCount: newest?.draftCount ?? 0,
      };
    });

  return (
    <ImportPageClient
      priorPackets={priorPackets}
      hosted={hosted}
      courses={courses}
    />
  );
}
