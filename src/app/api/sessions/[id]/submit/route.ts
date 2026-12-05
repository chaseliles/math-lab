import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { submitSession } from "@/lib/sessions";

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  try {
    const result = await submitSession(id, session.user.id);
    return NextResponse.json({
      score: result.score,
      perProblemFeedback: result.perProblemFeedback,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Submit failed" },
      { status: 400 }
    );
  }
}
