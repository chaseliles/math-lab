import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { AI_MODEL, getXaiClient } from "@/lib/ai";
import { logUsage } from "@/lib/usage";
import { prisma } from "@/lib/db";
import { parseJsonArrayFromModel } from "@/lib/import-stems";
import { CONTESTS, parseContest } from "@/lib/contests";
import { requireInstructorCourseId } from "@/lib/course-bank";
import type { AnswerType, ContentStatus } from "@prisma/client";

export const maxDuration = 120;

type Generated = {
  promptMd?: string;
  answerType?: string;
  canonicalAnswer?: string;
  choices?: string[];
  topic?: string;
  difficulty?: number;
  solutionMd?: string;
  wikiMd?: string;
};

const ANSWER_TYPES = [
  "MULTIPLE_CHOICE",
  "NUMBER",
  "EXPRESSION",
  "TEXT",
] as const;

function parseGenerated(raw: string): Generated | null {
  const arr = parseJsonArrayFromModel(raw);
  if (arr.length) return arr[0] as Generated;

  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
  cleaned = cleaned.replace(/```$/i, "").trim();
  try {
    const v = JSON.parse(cleaned);
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Generated;
  } catch {
    /* fall through */
  }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as Generated;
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
  if (session.user.role !== "INSTRUCTOR" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { takeAiRateLimit, aiRateLimitResponse } = await import(
    "@/lib/ai-rate-limit"
  );
  const limit = takeAiRateLimit(session.user.id, "generate", 20);
  if (!limit.ok) {
    return NextResponse.json(aiRateLimitResponse(limit.retryAfterSec), {
      status: 429,
    });
  }
  if (!process.env.XAI_API_KEY) {
    return NextResponse.json(
      { error: "XAI_API_KEY is not set. Add it to .env." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const contest =
      parseContest(body.contest != null ? String(body.contest) : null) ||
      "MATHEMATICS";
    const preferredTopic = String(body.topic || "").trim();
    const preferredAnswerType = String(body.answerType || "").trim();
    const starter = String(body.starterPrompt || body.promptMd || "").trim();
    const topics = CONTESTS[contest]?.topics || [];

    const answerHint =
      contest === "MATHEMATICS"
        ? 'REQUIRED: answerType MUST be "MULTIPLE_CHOICE" with exactly five A–E choices (choice text without letter prefixes). canonicalAnswer is the letter A–E only.'
        : preferredAnswerType &&
            ANSWER_TYPES.includes(
              preferredAnswerType as (typeof ANSWER_TYPES)[number]
            )
          ? `Prefer answerType "${preferredAnswerType}".`
          : contest === "NUMBER_SENSE"
            ? 'Prefer answerType "NUMBER" or "TEXT" (mental math; no calculator).'
            : 'Prefer answerType "NUMBER" for Calculator Applications.';

    const client = getXaiClient();
    const system = `You create original practice problems in the style of high school math contests.
Contest: ${contest}
Allowed topics: ${topics.join(", ")}

Return ONLY a valid JSON object (no markdown fences, no array wrapper) for ONE new problem:
{
  "promptMd": "Full problem in Markdown + LaTeX $...$",
  "answerType": "MULTIPLE_CHOICE" | "NUMBER" | "EXPRESSION" | "TEXT",
  "canonicalAnswer": "letter A-E for MC, or numeric/expression answer",
  "choices": ["option texts without letter prefixes"], // required if MULTIPLE_CHOICE
  "topic": one of the allowed topics,
  "difficulty": 1-5,
  "solutionMd": "brief correct solution with steps",
  "wikiMd": "short beginner how-to (steps, formula, watch-outs) for THIS problem"
}

Rules:
- ${answerHint}
- Original content only — do not copy copyrighted contest packets.
- Math in $...$ LaTeX.
- For MULTIPLE_CHOICE: five plausible A–E choices; only one correct; canonicalAnswer is the letter. Mathematics is always MC.
- If a starter idea is provided, build a complete contest-ready problem from it (fill missing numbers, wording, answer, choices).
- If no starter is provided, invent a solid mid-difficulty problem for the contest${preferredTopic ? ` and topic "${preferredTopic}"` : ""}.
- topic MUST be one of the allowed topics when possible.`;

    const userContent = starter
      ? `Create one complete contest-style problem from this starter idea / draft:

Contest: ${contest}
${preferredTopic ? `Preferred topic: ${preferredTopic}` : ""}
${preferredAnswerType ? `Preferred answer type: ${preferredAnswerType}` : ""}

Starter:
${starter}

Turn this into a full problem with correct answer${preferredAnswerType === "MULTIPLE_CHOICE" || (!preferredAnswerType && contest === "MATHEMATICS") ? ", choices," : ""} solution, and wiki notes.`
      : `Invent one original mid-difficulty ${contest} contest practice problem.
${preferredTopic ? `Topic: ${preferredTopic}` : `Pick an appropriate topic from the allowed list.`}
${preferredAnswerType ? `Answer type: ${preferredAnswerType}` : ""}
Make it contest-realistic with a correct answer and solution.`;

    const resp = await client.chat.completions.create({
      model: AI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userContent },
      ],
      temperature: 0.55,
      max_tokens: 3500,
    });

    const raw = resp.choices[0]?.message?.content || "";
    const d = parseGenerated(raw);
    const promptMd = String(d?.promptMd || "").trim();
    if (!d || !promptMd) {
      return NextResponse.json(
        { error: "Model returned no problem. Try again." },
        { status: 502 }
      );
    }

    const answerType = (
      contest === "MATHEMATICS"
        ? "MULTIPLE_CHOICE"
        : ANSWER_TYPES.includes(String(d.answerType || "") as (typeof ANSWER_TYPES)[number])
          ? d.answerType
          : preferredAnswerType &&
              ANSWER_TYPES.includes(
                preferredAnswerType as (typeof ANSWER_TYPES)[number]
              )
            ? preferredAnswerType
            : "NUMBER"
    ) as AnswerType;

    let interactionJson = "{}";
    if (answerType === "MULTIPLE_CHOICE") {
      const rawChoices = Array.isArray(d.choices) ? d.choices : [];
      const mapped = rawChoices.map((label, i) => ({
        id: String.fromCharCode(65 + i),
        label: String(label).replace(/^[A-E][).:]\s*/i, ""),
      }));
      // Mathematics always A–E (pad/truncate to 5)
      const letters = ["A", "B", "C", "D", "E"];
      const padded =
        contest === "MATHEMATICS"
          ? letters.map((id, i) => ({
              id,
              label: mapped[i]?.label ?? "",
            }))
          : mapped;
      // Ensure at least empty structure so editor shows MC mode
      interactionJson = JSON.stringify({
        choices:
          padded.length > 0
            ? padded
            : ["", "", "", "", ""].map((label, i) => ({
                id: String.fromCharCode(65 + i),
                label,
              })),
      });
    }

    const topic =
      String(d.topic || preferredTopic || "").trim() ||
      topics[0] ||
      "General";

    let courseId: string;
    try {
      courseId = await requireInstructorCourseId(
        { id: session.user.id, role: session.user.role },
        String(body.courseId || "")
      );
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Pick a course" },
        { status: 400 }
      );
    }

    const row = await prisma.problemBankItem.create({
      data: {
        courseId,
        contest,
        topic,
        subtopic: "",
        promptMd,
        answerType,
        canonicalAnswer: String(d.canonicalAnswer || "").trim(),
        interactionJson,
        solutionMd: String(d.solutionMd || "").trim(),
        wikiMd: String(d.wikiMd || "").trim(),
        difficulty: Math.min(
          5,
          Math.max(1, Number(d.difficulty) || 3)
        ),
        tolerance: 0.01,
        tagsJson: "[]",
        imageRelsJson: "[]",
        sourceMeet: "AI (Grok)",
        sourceYear: null,
        sourceProblemNumbers: "",
        stemGroupId: "",
        status: "DRAFT" as ContentStatus,
        authorId: session.user.id,
      },
    });

    await logUsage(session.user.id, "ai_generate_problem", {
      problemId: row.id,
      contest,
      topic: row.topic,
      hadStarter: Boolean(starter),
    });

    return NextResponse.json({
      ok: true,
      id: row.id,
      problem: {
        id: row.id,
        promptMd: row.promptMd,
        canonicalAnswer: row.canonicalAnswer,
        answerType: row.answerType,
        topic: row.topic,
      },
      message: "Draft created with Grok. Opening editor…",
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        error:
          e instanceof Error ? e.message : "Failed to generate problem with Grok",
      },
      { status: 500 }
    );
  }
}
