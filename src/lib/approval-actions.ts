"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import {
  assertCanManageProblem,
  instructorProblemWhere,
} from "@/lib/course-bank";
import { generateWikiOffline } from "@/lib/wiki-generate";

export async function approveAllShortcuts(): Promise<void> {
  await requireInstructor();
  await prisma.shortcut.updateMany({
    where: { pendingReview: true },
    data: { published: true, pendingReview: false },
  });
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
  revalidatePath("/app/library");
}

export async function approveAllDraftProblems(): Promise<void> {
  const user = await requireInstructor();
  const scope = await instructorProblemWhere(user);
  await prisma.problemBankItem.updateMany({
    where: { status: "DRAFT", ...scope },
    data: { status: "PUBLISHED" },
  });
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
}

/** Publish every waiting shortcut tip and draft problem. Flags stay open. */
export async function approveAllPendingContent(): Promise<void> {
  const user = await requireInstructor();
  const scope = await instructorProblemWhere(user);
  await prisma.$transaction([
    prisma.shortcut.updateMany({
      where: { pendingReview: true },
      data: { published: true, pendingReview: false },
    }),
    prisma.problemBankItem.updateMany({
      where: { status: "DRAFT", ...scope },
      data: { status: "PUBLISHED" },
    }),
  ]);
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
  revalidatePath("/app/library");
}

export async function publishPendingProblem(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return;
  await assertCanManageProblem(user, id);
  await prisma.problemBankItem.update({
    where: { id },
    data: { status: "PUBLISHED" },
  });
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/content");
}

export async function archivePendingProblem(formData: FormData): Promise<void> {
  const user = await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return;
  await assertCanManageProblem(user, id);
  await prisma.problemBankItem.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });
  revalidatePath("/instructor/approvals");
}

export async function resolveFlaggedIssue(formData: FormData): Promise<void> {
  await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return;
  await prisma.siteFeedback.update({
    where: { id },
    data: { status: "RESOLVED", resolvedAt: new Date() },
  });
  revalidatePath("/instructor/approvals");
  revalidatePath("/instructor/feedback");
}

export async function rewriteProblemWiki(formData: FormData): Promise<void> {
  await requireInstructor();
  const id = String(formData.get("id") || "");
  if (!id) return;
  const p = await prisma.problemBankItem.findUnique({ where: { id } });
  if (!p) return;
  const wikiMd = generateWikiOffline({
    contest: p.contest,
    topic: p.topic,
    num: p.sourceProblemNumbers,
    promptMd: p.promptMd,
    solutionMd: p.solutionMd,
    canonicalAnswer: p.canonicalAnswer,
    priorWiki: p.wikiMd,
    rewriteReason: "Instructor rewrite from item analysis",
  });
  await prisma.problemBankItem.update({
    where: { id },
    data: { wikiMd, wikiRewriteCount: { increment: 1 } },
  });
  revalidatePath("/instructor/analytics/items");
  revalidatePath("/instructor/content");
}
