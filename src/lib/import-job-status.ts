import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";

type DraftRef = { problemId?: string };

/**
 * Recompute ImportJob READY_FOR_REVIEW ↔ COMPLETED from linked draft problem
 * statuses (draftsJson[].problemId). Call after publish / status bulk changes.
 *
 * COMPLETED when every remaining linked problem is PUBLISHED or ARCHIVED
 * (or all problems were deleted). READY_FOR_REVIEW if any DRAFT/REVIEW left.
 */
export async function syncImportJobStatusesFromProblems() {
  const jobs = await prisma.importJob.findMany({
    where: {
      status: { in: ["READY_FOR_REVIEW", "COMPLETED"] },
    },
    select: { id: true, status: true, draftsJson: true },
  });

  const idsByJob = jobs.map((job) => {
    const drafts = safeJsonParse<DraftRef[]>(job.draftsJson, []);
    return [
      ...new Set(
        drafts
          .map((d) => String(d?.problemId || "").trim())
          .filter(Boolean)
      ),
    ];
  });

  const allIds = [...new Set(idsByJob.flat())];
  const statusById = new Map<string, string>();
  for (let i = 0; i < allIds.length; i += 400) {
    const slice = allIds.slice(i, i + 400);
    const problems = await prisma.problemBankItem.findMany({
      where: { id: { in: slice } },
      select: { id: true, status: true },
    });
    for (const p of problems) statusById.set(p.id, p.status);
  }

  const updates: { id: string; status: "READY_FOR_REVIEW" | "COMPLETED" }[] =
    [];
  jobs.forEach((job, i) => {
    const ids = idsByJob[i];
    let next: "READY_FOR_REVIEW" | "COMPLETED";
    if (!ids.length) {
      next = "COMPLETED";
    } else {
      const statuses = ids
        .map((id) => statusById.get(id))
        .filter((s): s is string => !!s);
      if (!statuses.length) next = "COMPLETED";
      else if (statuses.some((s) => s === "DRAFT" || s === "REVIEW")) {
        next = "READY_FOR_REVIEW";
      } else next = "COMPLETED";
    }
    if (next !== job.status) updates.push({ id: job.id, status: next });
  });

  if (updates.length) {
    await prisma.$transaction(
      updates.map((u) =>
        prisma.importJob.update({
          where: { id: u.id },
          data: { status: u.status },
        })
      )
    );
  }
  return { changed: updates.length };
}

/**
 * Dedupe source list for display: one row per file name (case-insensitive),
 * keep the newest job, status prefers READY_FOR_REVIEW if any duplicate still
 * needs review.
 */
export function dedupeImportJobsForDisplay<
  T extends {
    id: string;
    fileName: string;
    status: string;
    createdAt: string | Date;
  },
>(uploads: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const u of uploads) {
    const key = u.fileName.trim().toLowerCase();
    const list = groups.get(key) || [];
    list.push(u);
    groups.set(key, list);
  }

  const out: T[] = [];
  for (const list of groups.values()) {
    list.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const newest = { ...list[0] };
    if (list.some((u) => u.status === "READY_FOR_REVIEW")) {
      newest.status = "READY_FOR_REVIEW";
    } else if (list.every((u) => u.status === "COMPLETED" || u.status === "FAILED")) {
      // keep newest status (COMPLETED preferred over FAILED if mixed)
      if (list.some((u) => u.status === "COMPLETED")) {
        newest.status = "COMPLETED";
      }
    }
    out.push(newest);
  }

  out.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return out;
}
