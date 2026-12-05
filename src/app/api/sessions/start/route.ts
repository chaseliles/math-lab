import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { parseContest } from "@/lib/contests";
import { startPracticeSession } from "@/lib/sessions";
import { recommendPractice } from "@/lib/practice-recommend";
import type { PracticeMode } from "@prisma/client";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    // Smart start: auto-fill from performance recommendation
    if (body.smart === true || body.smart === "1") {
      const hint = parseContest(body.contest);
      const rec = await recommendPractice(session.user.id, {
        contest: hint || undefined,
      });
      const result = await startPracticeSession({
        userId: session.user.id,
        contest: rec.contest,
        mode: rec.mode,
        topics: rec.topics,
        problemCount: rec.problemCount,
        timeLimitSec: rec.timeLimitSec,
        difficultyMin: rec.difficultyMin,
        difficultyMax: rec.difficultyMax,
      });
      return NextResponse.json({
        sessionId: result.session.id,
        endsAt: result.session.endsAt,
        redirect: `/app/session/${result.session.id}`,
        recommendation: rec,
      });
    }

    const contest = parseContest(body.contest);
    if (!contest) {
      return NextResponse.json({ error: "Invalid contest" }, { status: 400 });
    }
    const mode = String(body.mode || "DRILL").toUpperCase() as PracticeMode;
    if (!["LEARN", "DRILL", "SPEED", "CONTEST"].includes(mode)) {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }

    const topics = Array.isArray(body.topics)
      ? body.topics.map((t: unknown) => String(t))
      : undefined;

    const timeLimitSec =
      body.timeLimitSec === null || body.timeLimitSec === ""
        ? null
        : body.timeLimitSec != null
          ? Number(body.timeLimitSec)
          : undefined;

    const result = await startPracticeSession({
      userId: session.user.id,
      contest,
      mode,
      topicFilter: body.topic ? String(body.topic) : undefined,
      topics,
      problemCount: body.problemCount ? Number(body.problemCount) : undefined,
      timeLimitSec,
      difficultyMin:
        body.difficultyMin != null ? Number(body.difficultyMin) : undefined,
      difficultyMax:
        body.difficultyMax != null ? Number(body.difficultyMax) : undefined,
      assignmentId: body.assignmentId ? String(body.assignmentId) : undefined,
      sourceYear: body.sourceYear ? Number(body.sourceYear) : undefined,
      sourceMeet: body.sourceMeet ? String(body.sourceMeet) : undefined,
      scrimmage: body.scrimmage === true || body.scrimmage === "1",
      allowPartial: body.allowPartial === true || body.allowPartial === "1",
      includeUntagged:
        body.includeUntagged === true || body.includeUntagged === "1",
      fixedProblemIds: Array.isArray(body.fixedProblemIds)
        ? body.fixedProblemIds.map((id: unknown) => String(id)).filter(Boolean)
        : undefined,
    });

    return NextResponse.json({
      sessionId: result.session.id,
      endsAt: result.session.endsAt,
      redirect: `/app/session/${result.session.id}`,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to start" },
      { status: 400 }
    );
  }
}
