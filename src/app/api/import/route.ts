import { auth } from "@/lib/auth";
import { requireInstructorCourseId } from "@/lib/course-bank";
import { prisma } from "@/lib/db";
import { CONTESTS, parseContest } from "@/lib/contests";
import {
  AI_MODEL,
  IMPORT_MODEL,
  buildImportSystem,
  getXaiClient,
} from "@/lib/ai";
import { logUsage } from "@/lib/usage";
import {
  copyImagesToProblemFolder,
  extractPdfImagesToPublic,
  extractTextFromUpload,
  mapImagesToDrafts,
} from "@/lib/pdf-extract";
import { buildImageReview } from "@/lib/import-image-review";
import {
  expandSharedStems,
  parseJsonArrayFromModel,
  type ImportDraftRaw,
} from "@/lib/import-stems";
import { normalizeTopic, sortDraftsByTopic } from "@/lib/import-topics";
import {
  buildDuplicateIndex,
  findDraftDuplicates,
  summarizeDuplicateScan,
  type DraftDuplicateResult,
  type DuplicateMatch,
} from "@/lib/import-duplicates";
import {
  chatWithXaiFile,
  deleteXaiFile,
  uploadXaiFile,
} from "@/lib/xai-files";
import fs from "fs";
import path from "path";
import { randomBytes } from "crypto";
import type { ContestType } from "@prisma/client";

/** Allow long multipass Grok imports (self-hosted Node). */
export const maxDuration = 1800;
export const dynamic = "force-dynamic";

const MAX_CHARS_PER_CHUNK = 16_000;

type ProgressEvent = {
  type: "progress";
  step: string;
  detail: string;
  percent: number;
};

type CompleteEvent = {
  type: "complete";
  jobId: string;
  drafts: Array<Record<string, unknown>>;
  status: string;
  meta: Record<string, unknown>;
  warnings: string[];
};

type ErrorEvent = {
  type: "error";
  error: string;
};

type StreamEvent = ProgressEvent | CompleteEvent | ErrorEvent;

function maxProblemsForContest(contest: ContestType): number {
  const n = CONTESTS[contest]?.problemCount ?? 80;
  // Headroom so a custom worksheet longer than the official form is not truncated.
  return Math.min(150, Math.max(n + 20, 80));
}

/** Larger batches = fewer file-read calls. */
function rangeSizeForContest(contest: ContestType): number {
  const n = maxProblemsForContest(contest);
  if (n >= 70) return 25;
  return 20;
}

/** Parse highest source problem number from drafts (for early-stop). */
function maxSourceNumber(drafts: ImportDraftRaw[]): number {
  let max = 0;
  for (const d of drafts) {
    const m = String(d.sourceNumbers || "").match(/(\d+)/g);
    if (!m) continue;
    for (const n of m) {
      const v = Number(n);
      if (Number.isFinite(v) && v > max) max = v;
    }
  }
  return max;
}

/**
 * Text-fallback burns more API credits. Only when multipass clearly under-delivered.
 * (Old threshold: <20 drafts → often re-paid for near-complete packets.)
 */
function shouldRunTextFallback(
  drafts: ImportDraftRaw[],
  maxProblems: number,
  extractMethod: string
): boolean {
  if (!drafts.length) return true;
  // Strong multipass — do not spend more tokens
  if (drafts.length >= Math.ceil(maxProblems * 0.55)) return false;
  // Grok files path already ran and produced a solid mid-size set
  if (
    extractMethod.includes("xai-files") &&
    drafts.length >= Math.min(18, Math.ceil(maxProblems * 0.35))
  ) {
    return false;
  }
  // Thin or failed multipass only
  return drafts.length < Math.min(12, Math.ceil(maxProblems * 0.25));
}

function encodeEvent(event: StreamEvent): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(event) + "\n");
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: "Unauthorized" }) + "\n", {
      status: 401,
      headers: { "Content-Type": "application/x-ndjson" },
    });
  }
  if (session.user.role !== "INSTRUCTOR" && session.user.role !== "ADMIN") {
    return new Response(JSON.stringify({ error: "Forbidden" }) + "\n", {
      status: 403,
      headers: { "Content-Type": "application/x-ndjson" },
    });
  }

  const userId = session.user.id;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return new Response(
      JSON.stringify({ type: "error", error: "Invalid form upload" }) + "\n",
      { status: 400, headers: { "Content-Type": "application/x-ndjson" } }
    );
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        try {
          controller.enqueue(encodeEvent(event));
        } catch {
          // client disconnected
        }
      };

      const progress = (step: string, detail: string, percent: number) => {
        send({ type: "progress", step, detail, percent });
      };

      try {
        const file = form.get("file") as File | null;
        const contest = parseContest(String(form.get("contest") || ""));
        const sourceYear = form.get("sourceYear")
          ? Number(form.get("sourceYear"))
          : null;
        const sourceMeet = String(form.get("sourceMeet") || "");
        let courseId: string;
        try {
          courseId = await requireInstructorCourseId(
            { id: userId, role: session.user.role },
            form.get("courseId") ? String(form.get("courseId")) : null
          );
        } catch (e) {
          send({
            type: "error",
            error: e instanceof Error ? e.message : "Pick a course for this import",
          });
          controller.close();
          return;
        }
        const textPaste = String(form.get("text") || "");

        if (!contest) {
          send({ type: "error", error: "Invalid contest" });
          controller.close();
          return;
        }

        const maxProblems = maxProblemsForContest(contest);
        const warnings: string[] = [];
        let fileName = "pasted.txt";
        let fileRel = "";
        let pdfBuf: Buffer | null = null;
        let pageCount: number | undefined;
        let extractMethod = "none";
        let xaiFileId: string | null = null;

        progress("prepare", "Validating file and contest settings…", 3);

        if (file && file.size > 0) {
          fileName = file.name;
          pdfBuf = Buffer.from(await file.arrayBuffer());
          if (pdfBuf.length > 25 * 1024 * 1024) {
            send({
              type: "error",
              error: "File too large (max 25MB).",
            });
            controller.close();
            return;
          }

          const dir = path.join(process.cwd(), "private", "imports", userId);
          fs.mkdirSync(dir, { recursive: true });
          const safe = `${Date.now()}-${randomBytes(4).toString("hex")}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const full = path.join(dir, safe);
          fs.writeFileSync(full, pdfBuf);
          fileRel = path.relative(process.cwd(), full);
          progress(
            "prepare",
            `Saved ${fileName} (${Math.round(pdfBuf.length / 1024)} KB)…`,
            6
          );
        }

        if (!pdfBuf && !textPaste.trim()) {
          send({ type: "error", error: "Drop a PDF or paste problem text." });
          controller.close();
          return;
        }

        const job = await prisma.importJob.create({
          data: {
            userId,
            courseId,
            contest,
            sourceYear,
            sourceMeet,
            fileName,
            fileRel: fileRel || "paste",
            status: "PROCESSING",
            extractedMd: "",
          },
        });

        let drafts: ImportDraftRaw[] = [];
        let localText = textPaste.trim();

        // --- Primary: multi-pass document read ---
        if (pdfBuf && process.env.XAI_API_KEY) {
          try {
            extractMethod = "xai-files-multipass";
            progress("upload", "Uploading packet…", 10);
            xaiFileId = (await uploadXaiFile(pdfBuf, fileName)).id;
            progress("upload", "Upload complete.", 14);

            const system = buildImportSystem({
              contest,
              allowedTopics: CONTESTS[contest].topics,
              maxProblems,
              compact: true,
            });
            // Instructor notes once (first pass only) — avoids re-billing long paste every pass
            const notesOnce = textPaste.trim().slice(0, 1500);

            const step = rangeSizeForContest(contest);
            const passes: { start: number; end: number }[] = [];
            for (let start = 1; start <= maxProblems; start += step) {
              passes.push({
                start,
                end: Math.min(start + step - 1, maxProblems),
              });
            }

            let emptyPassesInARow = 0;
            for (let pi = 0; pi < passes.length; pi++) {
              const { start, end } = passes[pi];
              // Early-stop only after we already extracted something and a later range is empty
              // (avoids bailing if pass 1 fails to parse, and skips paid empty high ranges)
              if (pi > 0 && emptyPassesInARow >= 1 && drafts.length > 0) {
                warnings.push(
                  `Stopped after #${start - 1} (next range returned no questions).`
                );
                progress(
                  "draft",
                  `Stopping multipass early at #${start - 1} (empty pass) — credit save.`,
                  68
                );
                break;
              }
              // If we already have problems well past this range start, skip (overlap/waste)
              const highest = maxSourceNumber(drafts);
              if (highest > 0 && start > highest + step) {
                warnings.push(
                  `Stopped at #${start} (highest extracted #${highest}).`
                );
                break;
              }

              const basePct = 16 + Math.round((pi / passes.length) * 52);
              progress(
                pi === 0 ? "read" : "draft",
                `Reading items #${start}–${end} (pass ${pi + 1}/${passes.length})…`,
                basePct
              );

              try {
                const userText = `Extract every question numbered (or clearly belonging to) #${start}–${end} from this file, with the key if present. Any subject. JSON array only, ≤${end - start + 1} items. Skip missing numbers. Keep solutionMd empty or one short line.
Contest tag ${contest}; year ${sourceYear || "?"}; meet ${sourceMeet || "?"}.${
                  pi === 0 && notesOnce
                    ? `\nNotes:\n${notesOnce}`
                    : ""
                }`;

                // Heartbeats keep the client stall timer alive during long reads
                let tick = 0;
                const heartbeat = setInterval(() => {
                  tick += 1;
                  progress(
                    pi === 0 ? "read" : "draft",
                    `Still reading #${start}–${end} (pass ${pi + 1}/${passes.length})… ${tick * 20}s elapsed`,
                    Math.min(67, basePct + Math.min(4, tick))
                  );
                }, 20_000);

                let raw: string;
                try {
                  raw = await chatWithXaiFile({
                    fileId: xaiFileId,
                    model: IMPORT_MODEL,
                    systemText: system,
                    userText,
                  });
                } finally {
                  clearInterval(heartbeat);
                }

                const batch = parseJsonArrayFromModel(raw) as ImportDraftRaw[];
                drafts.push(...batch);
                if (batch.length === 0) emptyPassesInARow += 1;
                else emptyPassesInARow = 0;

                const donePct =
                  16 + Math.round(((pi + 1) / passes.length) * 52);
                progress(
                  "draft",
                  `Pass ${pi + 1}/${passes.length} done: +${batch.length} (total ${drafts.length}).`,
                  Math.min(68, donePct)
                );
                warnings.push(
                  `Pass ${start}–${end}: ${batch.length} question(s).`
                );
              } catch (e) {
                // Don't treat API failure as "packet ended" — try remaining ranges
                emptyPassesInARow = 0;
                warnings.push(
                  `Pass ${start}–${end} failed: ${e instanceof Error ? e.message : "error"}`
                );
                progress(
                  "draft",
                  `Pass ${pi + 1}/${passes.length} failed — continuing…`,
                  16 + Math.round(((pi + 1) / passes.length) * 52)
                );
              }
            }
          } catch (e) {
            warnings.push(
              `Document read failed: ${e instanceof Error ? e.message : "unknown"}. Falling back to local text.`
            );
            extractMethod = "fallback";
            progress(
              "read",
              "Document read failed — falling back to local extract…",
              20
            );
          } finally {
            if (xaiFileId) {
              await deleteXaiFile(xaiFileId);
              xaiFileId = null;
            }
          }
        } else if (pdfBuf && !process.env.XAI_API_KEY) {
          warnings.push("AI API key missing — cannot read the PDF with document search.");
        } else if (!pdfBuf) {
          progress("upload", "Text-only import — skipping file upload.", 12);
        }

        // Local text extract
        if (pdfBuf) {
          progress("read", "Local PDF text extract (preview + fallback)…", 70);
          try {
            const extracted = await extractTextFromUpload(
              pdfBuf,
              fileName,
              file?.type
            );
            pageCount = extracted.pageCount;
            if (extracted.text.trim()) {
              localText = textPaste.trim()
                ? `${extracted.text}\n\n---\n${textPaste.trim()}`
                : extracted.text;
              if (extractMethod === "none" || extractMethod === "fallback") {
                extractMethod =
                  extractMethod === "fallback"
                    ? "local-text-fallback"
                    : "local-text";
              }
            }
          } catch (e) {
            warnings.push(
              `Local PDF extract: ${e instanceof Error ? e.message : "error"}`
            );
          }
        }

        await prisma.importJob.update({
          where: { id: job.id },
          data: { extractedMd: (localText || "").slice(0, 200_000) },
        });

        if (
          localText.trim() &&
          process.env.XAI_API_KEY &&
          shouldRunTextFallback(drafts, maxProblems, extractMethod)
        ) {
          progress(
            "draft",
            "Thin multipass — limited text-fallback (credit-capped)…",
            72
          );
          try {
            const more = await draftFromTextChunks({
              contest,
              text: localText,
              sourceYear,
              sourceMeet,
              maxProblems,
              // Cap chunks: full-PDF text fallback was a major credit burner
              maxChunks: drafts.length === 0 ? 3 : 2,
              onChunk: (i, n) => {
                progress(
                  "draft",
                  `Text fallback chunk ${i + 1}/${n}…`,
                  72 + Math.round(((i + 1) / n) * 6)
                );
              },
            });
            drafts.push(...more);
            warnings.push(`Text fallback added ${more.length} draft(s).`);
          } catch (e) {
            warnings.push(
              `Text AI draft failed: ${e instanceof Error ? e.message : "unknown"}`
            );
          }
        } else if (
          drafts.length > 0 &&
          localText.trim() &&
          !shouldRunTextFallback(drafts, maxProblems, extractMethod)
        ) {
          warnings.push(
            `Skipped text-fallback API pass (${drafts.length} drafts already — saves credits).`
          );
        }

        progress(
          "stems",
          "Expanding shared multi-problem stems onto each item…",
          80
        );
        drafts = (drafts || [])
          .filter((d) => d && (d.promptMd || d.sharedStemMd))
          .map((d) => ({
            ...d,
            promptMd: String(d.promptMd || d.sharedStemMd || "").trim(),
            topic: d.topic,
            images: Array.isArray(d.images) ? d.images : [],
            tags: Array.isArray(d.tags) ? d.tags : [],
            sourceNumbers: String(d.sourceNumbers || "").trim(),
          }));

        drafts = expandSharedStems(drafts);

        // Topic normalize/sort is local (instant) — Grok already set topic per problem
        progress(
          "sort",
          "Sorting topics…",
          84
        );
        drafts = drafts.map((d) => ({
          ...d,
          topic: normalizeTopic(contest, d.topic),
        }));
        drafts = dedupeDrafts(drafts).slice(0, maxProblems);
        drafts = sortDraftsByTopic(contest, drafts);

        /** Kept for post-save image review (orphan figures / missing links). */
        let extractedImgs: Awaited<
          ReturnType<typeof extractPdfImagesToPublic>
        > = [];

        if (pdfBuf) {
          progress(
            "images",
            "Rendering pages / extracting figures and linking…",
            88
          );
          try {
            extractedImgs = await extractPdfImagesToPublic(
              pdfBuf,
              job.id,
              80
            );
            mapImagesToDrafts(drafts, extractedImgs, {
              contest,
              totalProblems: drafts.length || maxProblems,
            });
            const embedded = extractedImgs.filter(
              (i) => i.kind === "embedded"
            ).length;
            const pages = extractedImgs.filter(
              (i) => i.kind === "page-render"
            ).length;
            const linked = drafts.filter(
              (d) => (d.imageUrls || []).length
            ).length;
            warnings.push(
              `Images: ${embedded} embedded + ${pages} page render(s); linked on ${linked}/${drafts.length} draft(s).`
            );
            progress(
              "images",
              `Linked diagrams on ${linked}/${drafts.length} drafts.`,
              92
            );
          } catch (e) {
            warnings.push(
              `Image extract: ${e instanceof Error ? e.message : "failed"}`
            );
          }
        } else {
          progress("images", "No PDF — skipping image extract.", 90);
        }

        // Per-problem how-to wikis are written on request (not generic templates).
        // Leave wikiMd empty so coaches / the agent can author them after review.
        for (const d of drafts) {
          if (!d.wikiMd) d.wikiMd = "";
        }

        progress(
          "done",
          "Checking bank for duplicate questions…",
          93
        );
        const existingBank = await prisma.problemBankItem.findMany({
          where: {
            courseId,
            contest,
            status: { not: "ARCHIVED" },
          },
          select: {
            id: true,
            status: true,
            promptMd: true,
            canonicalAnswer: true,
            topic: true,
            sourceProblemNumbers: true,
            sourceYear: true,
            sourceMeet: true,
          },
        });
        const dupIndex = buildDuplicateIndex(existingBank);
        const meetLabel = sourceMeet || "Import";
        const dupResults: DraftDuplicateResult[] = drafts.map((d) =>
          findDraftDuplicates(d, {
            sourceYear,
            sourceMeet: meetLabel,
            index: dupIndex,
          })
        );
        const dupSummary = summarizeDuplicateScan(dupResults);
        if (dupSummary.skipped || dupSummary.flagged) {
          warnings.push(
            `Duplicates: skipped ${dupSummary.skipped} already in bank (same contest/year/meet/#); flagged ${dupSummary.flagged} similar by prompt text.`
          );
        }

        const toSave = drafts.length - dupSummary.skipped;
        progress(
          "done",
          `Saving ${toSave} new draft(s)${
            dupSummary.skipped ? ` (${dupSummary.skipped} skipped as duplicates)` : ""
          }…`,
          95
        );
        const serializable: Array<Record<string, unknown>> = [];
        const skippedDuplicates: Array<Record<string, unknown>> = [];
        let saveIdx = 0;
        for (let i = 0; i < drafts.length; i++) {
          const d = drafts[i];
          const dup = dupResults[i];
          const dupPayload = {
            isDuplicate: dup.isDuplicate,
            skipCreate: dup.skipCreate,
            matches: dup.matches as DuplicateMatch[],
          };

          if (dup.skipCreate) {
            const primary = dup.matches[0];
            skippedDuplicates.push({
              promptMd: d.promptMd,
              topic: d.topic,
              sourceNumbers: d.sourceNumbers || "",
              problemId: primary?.problemId,
              duplicate: dupPayload,
            });
            continue;
          }

          saveIdx++;
          if (saveIdx % 10 === 0 || saveIdx === toSave) {
            progress(
              "done",
              `Saving draft ${saveIdx}/${toSave}…`,
              95 + Math.round((saveIdx / Math.max(1, toSave)) * 4)
            );
          }

          let interactionJson = "{}";
          // Mathematics is always multiple choice A–E
          const forceMathMc = contest === "MATHEMATICS";
          if (d.choices && Array.isArray(d.choices)) {
            const choices = d.choices.map((c, ci) => {
              if (typeof c === "string") {
                return {
                  id: String.fromCharCode(65 + ci),
                  label: c.replace(/^[A-E][).:]\s*/i, ""),
                };
              }
              return c;
            });
            // Pad / trim to A–E for Math when possible
            if (forceMathMc) {
              const letters = ["A", "B", "C", "D", "E"];
              const normalized = letters.map((id, ci) => {
                const existing = choices[ci] as
                  | string
                  | { id?: string; label?: string }
                  | undefined;
                if (existing && typeof existing === "object" && "label" in existing) {
                  return { id, label: String(existing.label || "") };
                }
                if (typeof existing === "string") {
                  return { id, label: existing.replace(/^[A-E][).:]\s*/i, "") };
                }
                return { id, label: "" };
              });
              interactionJson = JSON.stringify({ choices: normalized });
            } else {
              interactionJson = JSON.stringify({ choices });
            }
          } else if (forceMathMc) {
            // Ensure MC structure even if model omitted choices
            interactionJson = JSON.stringify({
              choices: ["A", "B", "C", "D", "E"].map((id) => ({
                id,
                label: "",
              })),
            });
          }
          const answerType = (
            forceMathMc
              ? "MULTIPLE_CHOICE"
              : ["MULTIPLE_CHOICE", "NUMBER", "EXPRESSION", "TEXT"].includes(
                    String(d.answerType || "")
                  )
                ? d.answerType
                : "NUMBER"
          ) as "MULTIPLE_CHOICE" | "NUMBER" | "EXPRESSION" | "TEXT";

          const created = await prisma.problemBankItem.create({
            data: {
              courseId,
              contest,
              topic: d.topic || "",
              promptMd: d.promptMd || "",
              answerType,
              canonicalAnswer: d.canonicalAnswer || "",
              interactionJson,
              solutionMd: d.solutionMd || "",
              wikiMd: d.wikiMd || "",
              difficulty: d.difficulty || 3,
              tagsJson: JSON.stringify(d.tags || []),
              imageRelsJson: "[]",
              stemGroupId: d.stemGroupId || "",
              sourceProblemNumbers: d.sourceNumbers || "",
              sourceYear,
              sourceMeet: meetLabel,
              status: "DRAFT",
              authorId: userId,
            },
          });

          const imageUrls = copyImagesToProblemFolder(
            created.id,
            d.imageUrls || []
          );
          if (imageUrls.length) {
            await prisma.problemBankItem.update({
              where: { id: created.id },
              data: { imageRelsJson: JSON.stringify(imageUrls) },
            });
          }

          serializable.push({
            problemId: created.id,
            promptMd: d.promptMd,
            answerType,
            canonicalAnswer: d.canonicalAnswer,
            choices: d.choices,
            topic: d.topic,
            difficulty: d.difficulty,
            solutionMd: d.solutionMd,
            wikiMd: d.wikiMd,
            tags: d.tags,
            sourceNumbers: d.sourceNumbers || "",
            stemGroupId: d.stemGroupId || "",
            sharedStemMd: d.sharedStemMd || "",
            images: d.images || [],
            imageUrls,
            duplicate: dup.isDuplicate ? dupPayload : undefined,
          });
        }

        await prisma.importJob.update({
          where: { id: job.id },
          data: {
            status: "READY_FOR_REVIEW",
            draftsJson: JSON.stringify(serializable),
            errorMessage: warnings.join(" | ").slice(0, 4000),
          },
        });

        await logUsage(userId, "import_job", {
          jobId: job.id,
          drafts: serializable.length,
          method: extractMethod,
          pageCount,
        });

        const byTopic: Record<string, number> = {};
        for (const d of serializable) {
          const t = String(d.topic || "Other");
          byTopic[t] = (byTopic[t] || 0) + 1;
        }

        const imageReview = buildImageReview(
          serializable.map((d) => ({
            problemId: String(d.problemId || ""),
            promptMd: String(d.promptMd || ""),
            sharedStemMd: String(d.sharedStemMd || ""),
            sourceNumbers: String(d.sourceNumbers || ""),
            topic: String(d.topic || ""),
            imageUrls: (d.imageUrls as string[]) || [],
          })),
          extractedImgs
        );
        if (
          imageReview.draftsNeedingImages.length ||
          imageReview.orphanImages.length
        ) {
          warnings.push(
            `Figure review: ${imageReview.draftsNeedingImages.length} draft(s) need a diagram; ${imageReview.orphanImages.length} unassigned figure(s). Assign packet question numbers before publish.`
          );
        }

        progress("done", "Import finished.", 100);
        send({
          type: "complete",
          jobId: job.id,
          drafts: serializable,
          status: "READY_FOR_REVIEW",
          meta: {
            fileName,
            pageCount,
            extractMethod,
            charCount: localText.length,
            byTopic,
            expectedMax: maxProblems,
            extractedPreview: localText.slice(0, 1200),
            imageCount: serializable.reduce(
              (n, d) => n + ((d.imageUrls as string[]) || []).length,
              0
            ),
            duplicatesSkipped: dupSummary.skipped,
            duplicatesFlagged: dupSummary.flagged,
            skippedDuplicates,
            imageGallery: imageReview.imageGallery,
            draftsNeedingImages: imageReview.draftsNeedingImages,
            orphanImages: imageReview.orphanImages,
          },
          warnings,
        });
      } catch (e) {
        console.error(e);
        send({
          type: "error",
          error: e instanceof Error ? e.message : "Import failed",
        });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

function dedupeDrafts(drafts: ImportDraftRaw[]): ImportDraftRaw[] {
  const byNum = new Map<string, ImportDraftRaw>();
  const byPrompt = new Set<string>();
  const out: ImportDraftRaw[] = [];

  for (const d of drafts) {
    const num = String(d.sourceNumbers || "")
      .replace(/\s+/g, "")
      .toLowerCase();
    const key = String(d.promptMd || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100)
      .toLowerCase();

    if (num && byNum.has(num)) {
      const prev = byNum.get(num)!;
      if ((d.promptMd || "").length > (prev.promptMd || "").length) {
        byNum.set(num, d);
      }
      continue;
    }
    if (key && byPrompt.has(key)) continue;
    if (num) byNum.set(num, d);
    if (key) byPrompt.add(key);
    out.push(d);
  }

  if (byNum.size) {
    const merged = new Map<string, ImportDraftRaw>();
    for (const d of out) {
      const num = String(d.sourceNumbers || "")
        .replace(/\s+/g, "")
        .toLowerCase();
      if (num && byNum.has(num)) merged.set(num, byNum.get(num)!);
      else merged.set(`p-${merged.size}`, d);
    }
    return [...merged.values()];
  }
  return out;
}

async function draftFromTextChunks(opts: {
  contest: ContestType;
  text: string;
  sourceYear: number | null;
  sourceMeet: string;
  maxProblems: number;
  /** Hard cap on API calls for this fallback path. */
  maxChunks?: number;
  onChunk?: (i: number, n: number) => void;
}): Promise<ImportDraftRaw[]> {
  const allowedTopics = CONTESTS[opts.contest].topics;
  const client = getXaiClient();
  const system = buildImportSystem({
    contest: opts.contest,
    allowedTopics,
    maxProblems: opts.maxProblems,
    compact: true,
  });

  const chunkLimit = Math.max(1, opts.maxChunks ?? 2);
  const chunks: string[] = [];
  for (let i = 0; i < opts.text.length; i += MAX_CHARS_PER_CHUNK) {
    chunks.push(opts.text.slice(i, i + MAX_CHARS_PER_CHUNK));
    if (chunks.length >= chunkLimit) break;
  }

  const all: ImportDraftRaw[] = [];
  for (let i = 0; i < chunks.length; i++) {
    if (all.length >= opts.maxProblems) break;
    opts.onChunk?.(i, chunks.length);
    const resp = await client.chat.completions.create({
      model: IMPORT_MODEL,
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: `Contest ${opts.contest}; year ${opts.sourceYear || "?"}; meet ${opts.sourceMeet || "?"}. Chunk ${i + 1}/${chunks.length}. JSON array only; skip long solutions.

${chunks[i]}`,
        },
      ],
      temperature: 0.15,
      // Smaller ceiling — we only need problem text + answers, not essays
      max_tokens: 6000,
    });
    const raw = resp.choices[0]?.message?.content || "[]";
    all.push(...(parseJsonArrayFromModel(raw) as ImportDraftRaw[]));
  }
  return all;
}
