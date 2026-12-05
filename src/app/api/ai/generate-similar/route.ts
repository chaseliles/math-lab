import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { AI_MODEL, getXaiClient } from "@/lib/ai";
import { logUsage } from "@/lib/usage";
import { prisma } from "@/lib/db";
import { parseJsonArrayFromModel } from "@/lib/import-stems";
import { CONTESTS } from "@/lib/contests";
import { canManageCourse } from "@/lib/course-access";
import type { AnswerType, ContestType, ContentStatus } from "@prisma/client";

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
    const sourceId = String(body.problemId || "");
    const count = Math.min(8, Math.max(1, Number(body.count) || 3));
    const save = body.save !== false;

    if (!sourceId) {
      return NextResponse.json({ error: "problemId required" }, { status: 400 });
    }

    const source = await prisma.problemBankItem.findUnique({
      where: { id: sourceId },
    });
    if (!source) {
      return NextResponse.json({ error: "Problem not found" }, { status: 404 });
    }
    if (
      !(await canManageCourse(
        { id: session.user.id, role: session.user.role },
        source.courseId
      ))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const contest = source.contest as ContestType;
    const topics = CONTESTS[contest]?.topics || [];
    let choices: string[] = [];
    try {
      const inter = JSON.parse(source.interactionJson || "{}") as {
        choices?: { id: string; label: string }[];
      };
      choices = (inter.choices || []).map((c) => c.label);
    } catch {
      choices = [];
    }

    const client = getXaiClient();
    const system = `You create original practice problems in the style of high school math contests.
Contest: ${contest}
Allowed topics: ${topics.join(", ")}

Return ONLY a valid JSON array (no markdown fences) of ${count} NEW problems similar in skill and difficulty to the seed, but with different numbers, wording, and answers.

Each object:
{
  "promptMd": "Markdown + LaTeX $...$",
  "answerType": "MULTIPLE_CHOICE" | "NUMBER" | "EXPRESSION" | "TEXT",
  "canonicalAnswer": "letter A-E for MC, or numeric/expression",
  "choices": ["option texts without letter prefixes"] // required if MULTIPLE_CHOICE, same count as seed when possible,
  "topic": one of the allowed topics,
  "difficulty": 1-5,
  "solutionMd": "brief correct solution",
  "wikiMd": "short beginner how-to (steps, formula, watch-outs) for THIS problem"
}

Rules:
- Match answerType of the seed when sensible.
- Do NOT copy the seed numbers or exact wording.
- Math in $...$ LaTeX.
- For MULTIPLE_CHOICE include 4–5 plausible choices; only one correct.
- canonicalAnswer for MC must be the letter of the correct choice.`;

    const userContent = `Generate ${count} similar problems based on this seed:

Contest: ${source.contest}
Topic: ${source.topic}
Difficulty: ${source.difficulty}
Answer type: ${source.answerType}
Prompt:
${source.promptMd}

Canonical answer: ${source.canonicalAnswer}
${choices.length ? `Choices:\n${choices.map((c, i) => `${String.fromCharCode(65 + i)}. ${c}`).join("\n")}` : ""}
${source.solutionMd ? `Solution notes:\n${source.solutionMd}` : ""}`;

    const resp = await client.chat.completions.create({
      model: AI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userContent },
      ],
      temperature: 0.55,
      max_tokens: 6000,
    });

    const raw = resp.choices[0]?.message?.content || "[]";
    const drafts = parseJsonArrayFromModel(raw) as Generated[];
    if (!Array.isArray(drafts) || !drafts.length) {
      return NextResponse.json(
        { error: "Model returned no problems. Try again." },
        { status: 502 }
      );
    }

    const created: Array<{
      id: string;
      promptMd: string;
      canonicalAnswer: string;
      answerType: string;
      topic: string;
      choices?: string[];
    }> = [];

    if (save) {
      for (const d of drafts.slice(0, count)) {
        const promptMd = String(d.promptMd || "").trim();
        if (!promptMd) continue;

        const answerType = (
          ["MULTIPLE_CHOICE", "NUMBER", "EXPRESSION", "TEXT"].includes(
            String(d.answerType || "")
          )
            ? d.answerType
            : source.answerType
        ) as AnswerType;

        let interactionJson = "{}";
        if (answerType === "MULTIPLE_CHOICE") {
          const rawChoices = Array.isArray(d.choices) ? d.choices : [];
          const mapped = rawChoices.map((label, i) => ({
            id: String.fromCharCode(65 + i),
            label: String(label).replace(/^[A-E][).:]\s*/i, ""),
          }));
          interactionJson = JSON.stringify({ choices: mapped });
        }

        const row = await prisma.problemBankItem.create({
          data: {
            courseId: source.courseId,
            contest,
            topic: String(d.topic || source.topic || "").trim() || source.topic,
            subtopic: source.subtopic || "",
            promptMd,
            answerType,
            canonicalAnswer: String(d.canonicalAnswer || "").trim(),
            interactionJson,
            solutionMd: String(d.solutionMd || "").trim(),
            wikiMd: String(d.wikiMd || "").trim(),
            difficulty: Math.min(
              5,
              Math.max(1, Number(d.difficulty) || source.difficulty || 3)
            ),
            tolerance: source.tolerance,
            tagsJson: source.tagsJson || "[]",
            imageRelsJson: "[]",
            sourceMeet: source.sourceMeet
              ? `${source.sourceMeet} (variant)`
              : "AI variant",
            sourceYear: source.sourceYear,
            sourceProblemNumbers: "",
            stemGroupId: "",
            status: "DRAFT" as ContentStatus,
            authorId: session.user.id,
          },
        });

        let choiceLabels: string[] | undefined;
        if (answerType === "MULTIPLE_CHOICE") {
          try {
            choiceLabels = (
              JSON.parse(interactionJson) as {
                choices?: { label: string }[];
              }
            ).choices?.map((c) => c.label);
          } catch {
            choiceLabels = undefined;
          }
        }

        created.push({
          id: row.id,
          promptMd: row.promptMd,
          canonicalAnswer: row.canonicalAnswer,
          answerType: row.answerType,
          topic: row.topic,
          choices: choiceLabels,
        });
      }
    } else {
      for (const d of drafts.slice(0, count)) {
        created.push({
          id: "",
          promptMd: String(d.promptMd || ""),
          canonicalAnswer: String(d.canonicalAnswer || ""),
          answerType: String(d.answerType || source.answerType),
          topic: String(d.topic || source.topic),
          choices: Array.isArray(d.choices)
            ? d.choices.map(String)
            : undefined,
        });
      }
    }

    await logUsage(session.user.id, "ai_generate_similar", {
      sourceId,
      count: created.length,
      saved: save,
    });

    return NextResponse.json({
      ok: true,
      count: created.length,
      problems: created,
      message: save
        ? `Saved ${created.length} draft problem(s). Review and publish when ready.`
        : `Generated ${created.length} problem(s) (not saved).`,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        error:
          e instanceof Error ? e.message : "Failed to generate similar problems",
      },
      { status: 500 }
    );
  }
}
