import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { copyImagesToProblemFolder } from "@/lib/pdf-extract";
import { safeJsonParse } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Assignment = {
  imageUrl: string;
  problemId: string;
  sourceNumbers?: string;
};

/**
 * Attach extracted import figures to draft problems and optionally set
 * packet source numbers after human review.
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "INSTRUCTOR" && session.user.role !== "ADMIN") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: jobId } = await ctx.params;
  const job = await prisma.importJob.findUnique({ where: { id: jobId } });
  if (!job) {
    return Response.json({ error: "Import job not found" }, { status: 404 });
  }
  if (job.userId !== session.user.id && session.user.role !== "ADMIN") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { assignments?: Assignment[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const assignments = Array.isArray(body.assignments) ? body.assignments : [];
  if (!assignments.length) {
    return Response.json({ error: "No assignments provided" }, { status: 400 });
  }

  const drafts = safeJsonParse<
    Array<{
      problemId?: string;
      imageUrls?: string[];
      sourceNumbers?: string;
      [k: string]: unknown;
    }>
  >(job.draftsJson, []);

  let updated = 0;
  for (const a of assignments) {
    const problemId = String(a.problemId || "").trim();
    const imageUrl = String(a.imageUrl || "").trim();
    if (!problemId || !imageUrl) continue;

    const problem = await prisma.problemBankItem.findUnique({
      where: { id: problemId },
      select: { id: true, imageRelsJson: true, sourceProblemNumbers: true },
    });
    if (!problem) continue;

    const existing = safeJsonParse<string[]>(problem.imageRelsJson, []);
    const copied = copyImagesToProblemFolder(problemId, [imageUrl]);
    const nextUrls = [...new Set([...existing, ...copied])];
    const sourceNumbers = String(a.sourceNumbers || "").trim();

    await prisma.problemBankItem.update({
      where: { id: problemId },
      data: {
        imageRelsJson: JSON.stringify(nextUrls),
        ...(sourceNumbers
          ? {
              sourceProblemNumbers:
                problem.sourceProblemNumbers?.trim() || sourceNumbers,
            }
          : {}),
      },
    });

    const di = drafts.findIndex((d) => d.problemId === problemId);
    if (di >= 0) {
      const d = drafts[di];
      d.imageUrls = [...new Set([...(d.imageUrls || []), ...copied])];
      if (sourceNumbers && !String(d.sourceNumbers || "").trim()) {
        d.sourceNumbers = sourceNumbers;
      }
    }
    updated++;
  }

  await prisma.importJob.update({
    where: { id: jobId },
    data: { draftsJson: JSON.stringify(drafts) },
  });

  return Response.json({
    ok: true,
    updated,
    message: `Linked ${updated} figure${updated === 1 ? "" : "s"} to packet questions.`,
    drafts,
  });
}
