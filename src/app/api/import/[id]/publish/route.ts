import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";
import { logAudit } from "@/lib/usage";

type Draft = {
  problemId?: string;
  promptMd?: string;
};

/**
 * Publish previously saved DRAFT problems from this import job.
 * (Import now creates DRAFT rows immediately with problemId on each draft.)
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "INSTRUCTOR" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const job = await prisma.importJob.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id }
        : { id, userId: session.user.id },
  });
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const drafts: Draft[] = Array.isArray(body.drafts)
    ? body.drafts
    : safeJsonParse(job.draftsJson, []);

  const ids = drafts
    .map((d) => d.problemId)
    .filter((x): x is string => !!x);

  let published = 0;
  if (ids.length) {
    // Job is already scoped to this user (or admin path below). Publish linked drafts.
    const result = await prisma.problemBankItem.updateMany({
      where: { id: { in: ids } },
      data: { status: "PUBLISHED" },
    });
    published = result.count;
  }

  await prisma.importJob.update({
    where: { id },
    data: {
      status: "COMPLETED",
      draftsJson: JSON.stringify(drafts),
    },
  });

  await logAudit(session.user.id, "import_publish", id, {
    published,
    ids: ids.length,
  });

  return NextResponse.json({
    ok: true,
    created: published,
    published,
    problemIds: ids,
  });
}
