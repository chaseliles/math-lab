import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { parseContest } from "@/lib/contests";
import { buildStudentPerformance } from "@/lib/student-performance";
import { recommendPractice } from "@/lib/practice-recommend";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const contest = parseContest(url.searchParams.get("contest"));

  const performance = await buildStudentPerformance(session.user.id, {
    contest: contest || undefined,
  });
  const focus = await recommendPractice(session.user.id, {
    contest: contest || undefined,
    perf: performance,
  });

  return NextResponse.json({ performance: { ...performance, focus } });
}
