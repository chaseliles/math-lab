import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { beginMockSession } from "@/lib/sessions";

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
    const updated = await beginMockSession(id, session.user.id);
    return NextResponse.json({
      ok: true,
      endsAt: updated.endsAt,
      startedAt: updated.startedAt,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not begin mock" },
      { status: 400 }
    );
  }
}
