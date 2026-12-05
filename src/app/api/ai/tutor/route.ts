import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getXaiClient, TUTOR_MODEL, TUTOR_SYSTEM } from "@/lib/ai";
import { logUsage } from "@/lib/usage";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { takeAiRateLimit, aiRateLimitResponse } = await import(
    "@/lib/ai-rate-limit"
  );
  const limit = takeAiRateLimit(session.user.id, "tutor", 40);
  if (!limit.ok) {
    return NextResponse.json(aiRateLimitResponse(limit.retryAfterSec), {
      status: 429,
    });
  }

  if (!process.env.XAI_API_KEY) {
    return NextResponse.json(
      {
        error:
          "AI tutor is not configured. Set XAI_API_KEY in .env (xAI console).",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const problemPrompt = String(body.problemPrompt || "");
    const studentAttempt = String(body.studentAttempt || "");
    const problemId = body.problemId ? String(body.problemId) : null;
    const messages = Array.isArray(body.messages) ? body.messages : [];

    const client = getXaiClient();
    const chatMessages = [
      { role: "system" as const, content: TUTOR_SYSTEM },
      {
        role: "system" as const,
        content: `Problem:\n${problemPrompt}\n\nStudent attempt so far: ${studentAttempt || "(none)"}`,
      },
      ...messages.map((m: { role: string; content: string }) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: String(m.content),
      })),
    ];

    const resp = await client.chat.completions.create({
      model: TUTOR_MODEL,
      messages: chatMessages,
      temperature: 0.4,
      max_tokens: 600,
    });

    const reply =
      resp.choices[0]?.message?.content?.trim() ||
      "Try restating what the problem is asking in your own words.";

    if (problemId) {
      await prisma.aiThread.create({
        data: {
          userId: session.user.id,
          problemId,
          messages: JSON.stringify([
            ...messages,
            { role: "assistant", content: reply },
          ]),
        },
      });
    }

    await logUsage(session.user.id, "ai_tutor", { problemId });

    return NextResponse.json({ reply });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Tutor failed" },
      { status: 500 }
    );
  }
}
