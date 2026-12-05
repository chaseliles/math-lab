import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { parseContest } from "@/lib/contests";
import { recommendPractice } from "@/lib/practice-recommend";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const contest = parseContest(url.searchParams.get("contest"));

  const recommendation = await recommendPractice(session.user.id, {
    contest: contest || undefined,
  });

  return NextResponse.json({ recommendation });
}
