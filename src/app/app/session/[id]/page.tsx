import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { CONTESTS, contestPath } from "@/lib/contests";
import {
  PracticePlayer,
  type PlayerProblem,
  type ScoreReport,
  type SessionRetrySettings,
} from "@/components/contest/PracticePlayer";
import { MockTestPlayer } from "@/components/contest/mock/MockTestPlayer";
import { safeJsonParse } from "@/lib/utils";
import { getContestTheme } from "@/lib/course-settings";
import { getStudentCourseContext } from "@/lib/course-context";
import { prepareSolutionMd } from "@/lib/grade";
import { DEFAULT_RULES, parseRulesJson } from "@/lib/scoring";
import type { MockAssemblyMeta } from "@/lib/mock-assembly";

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const session = await prisma.attemptSession.findFirst({
    where: { id, userId: user.id },
    include: {
      answers: { orderBy: { position: "asc" } },
    },
  });
  if (!session) notFound();

  const ids = safeJsonParse<string[]>(session.problemIdsJson, []);
  const problemsDb = await prisma.problemBankItem.findMany({
    where: { id: { in: ids } },
    include: {
      wikiRatings: {
        select: { stars: true, userId: true },
      },
    },
  });
  const order = new Map(ids.map((pid, i) => [pid, i]));
  problemsDb.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  const problems: PlayerProblem[] = problemsDb.map((p, i) => {
    const interaction = safeJsonParse<{
      choices?: { id: string; label: string }[];
    }>(p.interactionJson, {});
    const ratings = p.wikiRatings || [];
    const ratingCount = ratings.length;
    const avgStars =
      ratingCount > 0
        ? Math.round(
            (ratings.reduce((s, r) => s + r.stars, 0) / ratingCount) * 10
          ) / 10
        : 0;
    const mine = ratings.find((r) => r.userId === user.id);
    return {
      id: p.id,
      position: i,
      promptMd: p.promptMd,
      answerType: p.answerType,
      choices: interaction.choices,
      topic: p.topic,
      imageUrls: safeJsonParse<string[]>(p.imageRelsJson, []),
      wikiMd: p.wikiMd || "",
      wikiAvgStars: avgStars,
      wikiRatingCount: ratingCount,
      wikiMyStars: mine?.stars ?? null,
    };
  });

  const meta = CONTESTS[session.contest];
  // Tutor only during active Learn — not on timed modes or results review
  const allowTutor = session.mode === "LEARN" && session.status !== "SUBMITTED";
  const { settings } = await getStudentCourseContext(user.id);
  const theme = getContestTheme(settings, session.contest);

  const initialAnswers: Record<string, string> = {};
  const initialVoided: Record<string, boolean> = {};
  for (const a of session.answers) {
    if (a.voided) {
      initialVoided[a.problemId] = true;
    }
    if ((a.rawAnswer || "").trim()) {
      initialAnswers[a.problemId] = a.rawAnswer;
    }
  }

  // Prior best score for this contest + mode (excluding this session)
  const priorBest = await prisma.attemptSession.aggregate({
    where: {
      userId: user.id,
      contest: session.contest,
      mode: session.mode,
      status: "SUBMITTED",
      id: { not: session.id },
    },
    _max: { totalScore: true },
  });
  const previousBestScore =
    priorBest._max.totalScore != null ? priorBest._max.totalScore : null;

  let initialReport: ScoreReport | null = null;
  let initialFeedback:
    | Record<string, { correct: boolean; points: number; solutionMd?: string }>
    | undefined;

  if (session.status === "SUBMITTED") {
    const score = safeJsonParse<Partial<ScoreReport>>(session.scoreJson, {});
    initialReport = {
      totalScore: score.totalScore ?? session.totalScore ?? 0,
      maxPossible: score.maxPossible ?? session.maxPossible ?? 0,
      correctCount: score.correctCount ?? session.correctCount ?? 0,
      wrongCount: score.wrongCount ?? session.wrongCount ?? 0,
      skipCount: score.skipCount ?? session.skipCount ?? 0,
      attemptedCount:
        score.attemptedCount ??
        session.answers.filter(
          (a) => !!(a.rawAnswer || "").trim() || a.voided
        ).length,
    };

    const byProblem = new Map(problemsDb.map((p) => [p.id, p]));
    initialFeedback = {};
    for (const a of session.answers) {
      const prob = byProblem.get(a.problemId);
      initialFeedback[a.problemId] = {
        correct: !!a.isCorrect && !a.voided,
        points: a.points ?? 0,
        solutionMd:
          prepareSolutionMd(prob?.solutionMd, session.contest) || undefined,
      };
    }
  }

  const isMissedDrill = session.topicFilter === "Missed items";
  const topicsFromFilter = isMissedDrill
    ? []
    : (session.topicFilter || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

  let timeLimitSec: number | null = null;
  if (session.endsAt && session.startedAt) {
    timeLimitSec = Math.max(
      0,
      Math.round(
        (new Date(session.endsAt).getTime() -
          new Date(session.startedAt).getTime()) /
          1000
      )
    );
    if (timeLimitSec < 30) timeLimitSec = null;
  }

  const retrySettings: SessionRetrySettings = {
    contest: session.contest,
    contestPath: contestPath(session.contest),
    mode: session.mode,
    topics: topicsFromFilter,
    problemCount: problems.length || ids.length,
    timeLimitSec,
  };

  const contestTheme = {
    badge: theme.badge,
    orb: theme.orbA,
    jumpActive: theme.jumpActive,
    jumpFilled: theme.jumpFilled,
    soft: theme.soft,
  };

  // Full mock booklet for CONTEST mode
  if (session.mode === "CONTEST") {
    const assemblyMeta = safeJsonParse<MockAssemblyMeta | null>(
      session.metaJson,
      null
    );
    const pack = session.scoringPackId
      ? await prisma.scoringPack.findUnique({
          where: { id: session.scoringPackId },
        })
      : await prisma.scoringPack.findFirst({
          where: { contest: session.contest, isDefault: true },
        });
    const rules = pack
      ? parseRulesJson(pack.rulesJson, session.contest)
      : DEFAULT_RULES[session.contest];

    const mockTimeLimit =
      assemblyMeta?.timeLimitSec ||
      timeLimitSec ||
      rules.timeLimitSec;

    const scoringLine =
      session.contest === "NUMBER_SENSE"
        ? `+${rules.correctPoints} / ${rules.wrongPoints} wrong / ${rules.skipPoints} skip-through-last`
        : `+${rules.correctPoints} / ${rules.wrongPoints} wrong / blanks free`;

    // pendingStart: endsAt null means preflight (unless already submitted)
    const metaForPlayer: MockAssemblyMeta = assemblyMeta?.kind
      ? {
          ...assemblyMeta,
          pendingStart:
            session.status !== "SUBMITTED" && !session.endsAt
              ? true
              : false,
        }
      : {
          kind: "mock",
          contest: session.contest,
          targetCount: rules.problemCount,
          actualCount: problems.length,
          partial: problems.length < rules.problemCount,
          pendingStart: session.status !== "SUBMITTED" && !session.endsAt,
          timeLimitSec: mockTimeLimit,
        };

    return (
      <MockTestPlayer
        sessionId={session.id}
        contest={session.contest}
        contestName={meta.name}
        problems={problems}
        endsAt={session.endsAt?.toISOString()}
        meta={metaForPlayer}
        timeLimitSec={mockTimeLimit}
        scoringLine={scoringLine}
        initialReport={initialReport}
        initialAnswers={initialAnswers}
        initialVoided={initialVoided}
        initialFeedback={initialFeedback}
        previousBestScore={previousBestScore}
        retrySettings={retrySettings}
        contestTheme={contestTheme}
      />
    );
  }

  return (
    <PracticePlayer
      sessionId={session.id}
      mode={session.mode}
      contestName={meta.name}
      problems={problems}
      endsAt={session.endsAt?.toISOString()}
      allowTutor={allowTutor}
      initialReport={initialReport}
      initialAnswers={initialAnswers}
      initialFeedback={initialFeedback}
      previousBestScore={previousBestScore}
      retrySettings={retrySettings}
      contestTheme={contestTheme}
    />
  );
}
