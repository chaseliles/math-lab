import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { gradeAnswer } from "@/lib/grade";
import { sessionTimerExpired } from "@/lib/sessions";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const body = await req.json();
  const problemId = String(body.problemId || "");
  const rawAnswer = String(body.rawAnswer ?? "");
  const gradeNow = !!body.gradeNow;
  const voided = !!body.voided;

  const attempt = await prisma.attemptSession.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!attempt) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  if (attempt.status === "SUBMITTED") {
    return NextResponse.json({ error: "Already submitted" }, { status: 400 });
  }

  // CONTEST: block answer writes after timer (submit still allowed)
  if (sessionTimerExpired(attempt.endsAt)) {
    return NextResponse.json(
      { error: "Time expired — submit to finish" },
      { status: 400 }
    );
  }

  // CONTEST preflight: allow saving answers only after begin (endsAt set)
  // Actually: allow saving during preflight so students can peek? No — real tests
  // don't start until clock. Block until begin for CONTEST.
  if (attempt.mode === "CONTEST" && !attempt.endsAt) {
    return NextResponse.json(
      { error: "Begin the mock test before answering" },
      { status: 400 }
    );
  }

  const ans = await prisma.attemptAnswer.findFirst({
    where: { sessionId: id, problemId },
    include: { problem: true },
  });
  if (!ans) {
    return NextResponse.json({ error: "Problem not in session" }, { status: 404 });
  }

  // Once voided, stay voided (no un-void)
  if (ans.voided && !voided) {
    return NextResponse.json({
      ok: true,
      feedback: null,
      voided: true,
    });
  }

  if (voided) {
    await prisma.attemptAnswer.update({
      where: { id: ans.id },
      data: {
        rawAnswer: "",
        isSkipped: false,
        isCorrect: false,
        voided: true,
      },
    });
    return NextResponse.json({ ok: true, feedback: null, voided: true });
  }

  await prisma.attemptAnswer.update({
    where: { id: ans.id },
    data: {
      rawAnswer,
      isSkipped: !rawAnswer.trim(),
      voided: false,
    },
  });

  let feedback: { correct: boolean; points: number; solutionMd?: string } | null =
    null;

  if (gradeNow && rawAnswer.trim()) {
    const g = await gradeAnswer({
      answerType: ans.problem.answerType,
      student: rawAnswer,
      canonical: ans.problem.canonicalAnswer,
      tolerance: ans.problem.tolerance,
      contest: attempt.contest,
      solutionMd: ans.problem.solutionMd,
    });
    await prisma.attemptAnswer.update({
      where: { id: ans.id },
      data: {
        isCorrect: g.correct,
        isSkipped: false,
        gradedAt: new Date(),
      },
    });
    const { prepareSolutionMd } = await import("@/lib/grade");
    feedback = {
      correct: g.correct,
      points: g.correct ? 1 : 0,
      solutionMd: prepareSolutionMd(ans.problem.solutionMd, attempt.contest),
    };
  }

  return NextResponse.json({ ok: true, feedback });
}
