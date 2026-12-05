import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { AI_MODEL, getXaiClient } from "@/lib/ai";
import { prisma } from "@/lib/db";
import { logUsage } from "@/lib/usage";
import { CONTESTS, parseContest } from "@/lib/contests";
import {
  SMART_MATCH_THRESHOLD,
  smartSearchShortcuts,
} from "@/lib/shortcut-search";

export const maxDuration = 90;

type Draft = {
  contest?: string;
  topic?: string;
  title?: string;
  bodyMd?: string;
  quality?: number;
  reason?: string;
};

function parseDraft(raw: string): Draft | null {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
  cleaned = cleaned.replace(/```$/i, "").trim();
  try {
    const v = JSON.parse(cleaned);
    if (v && typeof v === "object") return v as Draft;
  } catch {
    /* fall through */
  }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as Draft;
    } catch {
      return null;
    }
  }
  return null;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { takeAiRateLimit, aiRateLimitResponse } = await import(
    "@/lib/ai-rate-limit"
  );
  const limit = takeAiRateLimit(session.user.id, "research", 20);
  if (!limit.ok) {
    return NextResponse.json(aiRateLimitResponse(limit.retryAfterSec), {
      status: 429,
    });
  }
  if (!process.env.XAI_API_KEY) {
    return NextResponse.json(
      {
        error:
          "AI research is not configured (missing XAI_API_KEY). Ask an instructor to add a tip manually.",
      },
      { status: 503 }
    );
  }

  let body: { query?: string; contest?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const query = String(body.query || "").trim();
  if (query.length < 2) {
    return NextResponse.json({ error: "Enter a search topic first." }, { status: 400 });
  }
  if (query.length > 200) {
    return NextResponse.json({ error: "Query is too long." }, { status: 400 });
  }

  const preferredContest = parseContest(
    body.contest != null ? String(body.contest) : null
  );

  // 1) Local smart search against published tips
  const published = await prisma.shortcut.findMany({
    where: { published: true, pendingReview: false },
    select: {
      id: true,
      contest: true,
      topic: true,
      title: true,
      bodyMd: true,
    },
  });
  const localHits = smartSearchShortcuts(published, query, {
    threshold: SMART_MATCH_THRESHOLD,
  });

  if (localHits.length > 0) {
    return NextResponse.json({
      ok: true,
      mode: "local",
      message: `Found ${localHits.length} related tip${localHits.length === 1 ? "" : "s"} in the library.`,
      matches: localHits.map((h) => ({
        id: h.id,
        title: h.title,
        contest: h.contest,
        topic: h.topic,
        score: h.searchScore,
        reasons: h.matchReasons,
      })),
    });
  }

  // 2) Dedupe: already pending for same query?
  const existingPending = await prisma.shortcut.findFirst({
    where: {
      pendingReview: true,
      sourceQuery: { equals: query },
    },
  });
  // also loose match on sourceQuery contains
  const loosePending =
    existingPending ||
    (await prisma.shortcut.findFirst({
      where: {
        pendingReview: true,
        OR: [
          { sourceQuery: { contains: query } },
          { title: { contains: query } },
        ],
      },
    }));

  if (loosePending) {
    return NextResponse.json({
      ok: true,
      mode: "already_pending",
      message:
        "A draft for this topic is already waiting for instructor approval. Preview it below — it appears in the full library only after they publish it.",
      draft: {
        id: loosePending.id,
        title: loosePending.title,
        contest: loosePending.contest,
        topic: loosePending.topic,
        bodyMd: loosePending.bodyMd,
        sourceQuery: loosePending.sourceQuery,
        quality: null,
        reason: "",
        pendingReview: true,
        published: false,
      },
    });
  }

  // 3) Ask Grok to draft a contest-style tip
  try {
    const client = getXaiClient();
    const topicsList = Object.values(CONTESTS)
      .flatMap((c) => c.topics.map((t) => `${c.id}:${t}`))
      .join(", ");

    const system = `You write high-school contest mental-math / strategy "shortcut" cards for Number Sense, Calculator Applications, and Mathematics.

Return ONLY valid JSON (no markdown fences):
{
  "contest": "NUMBER_SENSE" | "CALCULATOR" | "MATHEMATICS",
  "topic": "short topic label from allowed list when possible",
  "title": "card title; put math in $...$ LaTeX where helpful",
  "bodyMd": "markdown body with $...$ / $$...$$ LaTeX, clear steps, 1-3 worked examples",
  "quality": 1-5,
  "reason": "one sentence why this tip is contest-useful"
}

Rules:
- Prefer NUMBER_SENSE for mental-math rules (divisibility, multiply tricks, etc.).
- quality >= 4 only if the tip is accurate and commonly useful on contest-style tests.
- If the request is nonsense, unsafe, or not contest math, set quality to 1 and still return JSON with a brief body explaining it's not applicable.
- Do NOT invent incorrect number tricks. Standard school math only.
- bodyMd should be scannable (bullets or short sections), not a textbook chapter.
- Allowed topics (use closest): ${topicsList}
${preferredContest ? `Prefer contest ${preferredContest} if it fits.` : ""}`;

    const completion = await client.chat.completions.create({
      model: AI_MODEL,
      temperature: 0.3,
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: `Student searched the shortcuts library for: "${query}"
No existing tip matched well. Draft one excellent shortcut card for this topic if it belongs on a contest-math prep site.`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content || "";
    const draft = parseDraft(raw);
    if (!draft?.title || !draft?.bodyMd) {
      return NextResponse.json(
        { error: "AI did not return a usable tip draft. Try a clearer query." },
        { status: 502 }
      );
    }

    const quality = Number(draft.quality) || 0;
    if (quality < 3) {
      return NextResponse.json({
        ok: true,
        mode: "rejected_quality",
        message:
          draft.reason ||
          "Grok did not find a solid contest-ready tip for that query. Try different words or ask your instructor.",
        quality,
      });
    }

    const contest =
      parseContest(draft.contest != null ? String(draft.contest) : null) ||
      preferredContest ||
      "NUMBER_SENSE";
    const topic = String(draft.topic || "Number theory").slice(0, 80);
    const title = String(draft.title).slice(0, 200);
    const bodyMd = String(draft.bodyMd).slice(0, 12000);

    // position: put drafts after library cards
    const maxPos = await prisma.shortcut.aggregate({
      where: { contest },
      _max: { position: true },
    });
    const position = (maxPos._max.position ?? 0) + 10;

    const created = await prisma.shortcut.create({
      data: {
        contest,
        topic,
        title,
        bodyMd,
        position,
        published: false,
        pendingReview: true,
        sourceQuery: query,
        authorId: session.user.id,
      },
    });

    await logUsage(session.user.id, "shortcut_research", {
      query,
      shortcutId: created.id,
      quality,
      contest,
    });

    return NextResponse.json({
      ok: true,
      mode: "draft_pending",
      message:
        "Grok drafted a tip for instructor review. Preview it below — it goes live in the library only after approval.",
      draft: {
        id: created.id,
        title: created.title,
        contest: created.contest,
        topic: created.topic,
        bodyMd: created.bodyMd,
        sourceQuery: created.sourceQuery,
        quality,
        reason: draft.reason || "",
        pendingReview: true,
        published: false,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Research failed";
    console.error("[shortcuts/research]", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
