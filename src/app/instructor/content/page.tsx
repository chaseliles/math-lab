import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { instructorProblemWhere } from "@/lib/course-bank";
import { listAccessibleCourseIds } from "@/lib/course-access";
import { instructorHostedMetas } from "@/lib/hosted-contests";
import { ContentStudioClient } from "./ContentStudioClient";
import {
  dedupeImportJobsForDisplay,
  syncImportJobStatusesFromProblems,
} from "@/lib/import-job-status";
import { safeJsonParse } from "@/lib/utils";

export default async function ContentPage({
  searchParams,
}: {
  searchParams?: Promise<{
    job?: string;
    contest?: string;
    meet?: string;
    year?: string;
    status?: string;
    q?: string;
  }>;
}) {
  const user = await requireInstructor();
  const [bankWhere, courseIds, hosted] = await Promise.all([
    instructorProblemWhere(user),
    listAccessibleCourseIds(user),
    instructorHostedMetas(user),
  ]);
  // Keep READY FOR REVIEW badges in sync with problem publish state
  await syncImportJobStatusesFromProblems();

  const sp = searchParams ? await searchParams : {};
  const jobWhere =
    courseIds === "all"
      ? {}
      : {
          OR: [
            { userId: user.id },
            { courseId: { in: courseIds.length ? courseIds : ["__none__"] } },
          ],
        };

  const [problems, uploads] = await Promise.all([
    prisma.problemBankItem.findMany({
      where: bankWhere,
      orderBy: { updatedAt: "desc" },
      take: 500,
      select: {
        id: true,
        contest: true,
        topic: true,
        subtopic: true,
        status: true,
        difficulty: true,
        answerType: true,
        canonicalAnswer: true,
        promptMd: true,
        sourceMeet: true,
        sourceYear: true,
        sourceProblemNumbers: true,
        stemGroupId: true,
        imageRelsJson: true,
        updatedAt: true,
      },
    }),
    prisma.importJob.findMany({
      where: jobWhere,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        fileName: true,
        contest: true,
        status: true,
        sourceMeet: true,
        sourceYear: true,
        createdAt: true,
        errorMessage: true,
        user: { select: { name: true, username: true } },
      },
    }),
  ]);

  const uploadRows = dedupeImportJobsForDisplay(
    uploads.map((u) => ({
      id: u.id,
      fileName: u.fileName,
      contest: u.contest,
      status: u.status,
      sourceMeet: u.sourceMeet,
      sourceYear: u.sourceYear,
      createdAt: u.createdAt.toISOString(),
      errorMessage: u.errorMessage,
      uploader: u.user?.name || u.user?.username || "—",
    }))
  );

  /** Deep-link from Import page: filter to problems from one packet. */
  let focus: {
    jobId: string;
    fileName: string;
    contest: string;
    sourceMeet: string;
    sourceYear: number | null;
    problemIds: string[];
  } | null = null;

  if (sp.job) {
    const job = await prisma.importJob.findUnique({
      where: { id: sp.job },
      select: {
        id: true,
        fileName: true,
        contest: true,
        sourceMeet: true,
        sourceYear: true,
        draftsJson: true,
      },
    });
    if (job) {
      const draftList = safeJsonParse<Array<{ problemId?: string }>>(
        job.draftsJson,
        []
      );
      const problemIds = [
        ...new Set(
          draftList
            .map((d) => String(d?.problemId || "").trim())
            .filter(Boolean)
        ),
      ];
      focus = {
        jobId: job.id,
        fileName: job.fileName,
        contest: job.contest,
        sourceMeet: job.sourceMeet,
        sourceYear: job.sourceYear,
        problemIds,
      };
    }
  }

  const initialFilters = {
    contest: sp.contest || focus?.contest || "ALL",
    status: sp.status || "ALL",
    q: sp.q || "",
    meet: sp.meet || focus?.sourceMeet || "",
    year: sp.year || (focus?.sourceYear != null ? String(focus.sourceYear) : ""),
  };

  return (
    <ContentStudioClient
      problems={problems.map((p) => ({
        id: p.id,
        contest: p.contest,
        topic: p.topic,
        subtopic: p.subtopic,
        status: p.status,
        difficulty: p.difficulty,
        answerType: p.answerType,
        canonicalAnswer: p.canonicalAnswer,
        promptMd: (p.promptMd || "").replace(/\s+/g, " ").slice(0, 480),
        sourceMeet: p.sourceMeet,
        sourceYear: p.sourceYear,
        sourceProblemNumbers: p.sourceProblemNumbers,
        stemGroupId: p.stemGroupId,
        imageUrls: safeJsonParse<string[]>(p.imageRelsJson, []),
        updatedAt: p.updatedAt.toISOString(),
      }))}
      uploads={uploadRows}
      initialFilters={initialFilters}
      focusImportJob={focus}
      hosted={hosted}
    />
  );
}
