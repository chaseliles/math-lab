"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import {
  rewriteWikiForProblem,
  WIKI_LOW_RATING_THRESHOLD,
  WIKI_MAX_AUTO_REWRITES,
} from "@/lib/wiki-generate";

export type RateWikiResult =
  | {
      ok: true;
      stars: number;
      avgStars: number;
      ratingCount: number;
      rewritten: boolean;
      wikiMd?: string;
    }
  | { ok: false; error: string };

/**
 * Upsert a 1–5 star usefulness rating for a problem how-to wiki.
 * Ratings ≤ WIKI_LOW_RATING_THRESHOLD trigger an automatic rewrite
 * (AI when configured, otherwise offline generator). Prior ratings are
 * cleared after a rewrite so the new page is judged fresh.
 */
export async function rateWiki(
  problemId: string,
  stars: number
): Promise<RateWikiResult> {
  const user = await requireUser();
  const s = Math.round(Number(stars));
  if (!Number.isFinite(s) || s < 1 || s > 5) {
    return { ok: false, error: "Stars must be between 1 and 5." };
  }
  if (!problemId) {
    return { ok: false, error: "Missing problem." };
  }

  const { studentPublishedProblemWhere } = await import("@/lib/course-bank");
  const courseScope = await studentPublishedProblemWhere(user.id);
  const problem = await prisma.problemBankItem.findFirst({
    where: { id: problemId, ...courseScope },
    select: {
      id: true,
      contest: true,
      topic: true,
      promptMd: true,
      solutionMd: true,
      canonicalAnswer: true,
      sourceProblemNumbers: true,
      wikiMd: true,
      wikiRewriteCount: true,
    },
  });
  if (!problem) {
    return { ok: false, error: "Problem not found." };
  }

  await prisma.wikiRating.upsert({
    where: {
      problemId_userId: { problemId, userId: user.id },
    },
    create: { problemId, userId: user.id, stars: s },
    update: { stars: s },
  });

  let rewritten = false;
  let wikiMd = problem.wikiMd;

  if (
    s <= WIKI_LOW_RATING_THRESHOLD &&
    problem.wikiRewriteCount < WIKI_MAX_AUTO_REWRITES
  ) {
    const { wikiMd: next } = await rewriteWikiForProblem({
      contest: problem.contest,
      topic: problem.topic,
      num: problem.sourceProblemNumbers,
      promptMd: problem.promptMd,
      solutionMd: problem.solutionMd,
      canonicalAnswer: problem.canonicalAnswer,
      priorWiki: problem.wikiMd,
      rewriteReason: `Student rated ${s}/5 stars`,
    });

    if (next.trim() && next.trim() !== problem.wikiMd.trim()) {
      await prisma.$transaction([
        prisma.problemBankItem.update({
          where: { id: problemId },
          data: {
            wikiMd: next,
            wikiRewriteCount: { increment: 1 },
          },
        }),
        // Fresh slate for the rewritten page
        prisma.wikiRating.deleteMany({ where: { problemId } }),
      ]);
      wikiMd = next;
      rewritten = true;
    }
  }

  const agg = rewritten
    ? { _avg: { stars: null as number | null }, _count: { _all: 0 } }
    : await prisma.wikiRating.aggregate({
        where: { problemId },
        _avg: { stars: true },
        _count: { _all: true },
      });

  const ratingCount = rewritten ? 0 : agg._count._all;
  const avgStars = rewritten
    ? 0
    : Math.round(((agg._avg.stars ?? 0) as number) * 10) / 10;

  revalidatePath("/app");
  revalidatePath("/instructor/content");

  return {
    ok: true,
    stars: rewritten ? 0 : s,
    avgStars,
    ratingCount,
    rewritten,
    wikiMd: rewritten ? wikiMd : undefined,
  };
}
