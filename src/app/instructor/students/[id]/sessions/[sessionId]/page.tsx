import { notFound } from "next/navigation";
import { requireInstructor } from "@/lib/session";
import { loadInstructorSession } from "@/lib/instructor-grade";
import { PageShell } from "@/components/ui/PageHero";
import {
  InstructorSessionReview,
  type ReviewSession,
} from "./InstructorSessionReview";

export default async function InstructorSessionPage({
  params,
}: {
  params: Promise<{ id: string; sessionId: string }>;
}) {
  const instructor = await requireInstructor();
  const { id: studentId, sessionId } = await params;

  const session = await loadInstructorSession(
    sessionId,
    studentId,
    instructor.id,
    instructor.role
  );
  if (!session) notFound();

  const initial: ReviewSession = {
    id: session.id,
    studentId: session.user.id,
    studentName: session.user.name,
    studentUsername: session.user.username,
    contest: session.contest,
    mode: session.mode,
    status: session.status,
    totalScore: session.totalScore,
    maxPossible: session.maxPossible,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    skipCount: session.skipCount,
    submittedAt: session.submittedAt?.toISOString() ?? null,
    startedAt: session.startedAt.toISOString(),
    answers: session.answers.map((a) => ({
      id: a.id,
      position: a.position,
      problemId: a.problemId,
      rawAnswer: a.rawAnswer,
      isCorrect: a.isCorrect,
      isSkipped: a.isSkipped,
      voided: a.voided,
      points: a.points,
      promptMd: a.problem.promptMd,
      topic: a.problem.topic,
      answerType: a.problem.answerType,
      canonicalAnswer: a.problem.canonicalAnswer,
    })),
  };

  return (
    <PageShell>
      <InstructorSessionReview initial={initial} />
    </PageShell>
  );
}
