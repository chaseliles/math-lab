"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MathText } from "@/components/math/MathText";
import { RichProblemEditor } from "@/components/math/RichProblemEditor";

import { deleteProblem, updateProblem } from "@/lib/instructor-actions";
import { CONTESTS } from "@/lib/contests";

type GeneratedProblem = {
  id: string;
  promptMd: string;
  canonicalAnswer: string;
  answerType: string;
  topic: string;
  choices?: string[];
};

type Props = {
  /** Where Back / Delete should return (import review, packet filter, or studio). */
  returnTo?: string;
  problem: {
    id: string;
    contest: string;
    topic: string;
    subtopic: string;
    promptMd: string;
    answerType: string;
    canonicalAnswer: string;
    solutionMd: string;
    wikiMd: string;
    rubricHints: string;
    choicesLines: string;
    difficulty: number;
    tolerance: number;
    status: string;
    sourceMeet: string;
    sourceYear: number | null;
    sourceProblemNumbers: string;
    stemGroupId: string;
    tags: string;
    imageUrls: string[];
    imageRelsJson: string;
  };
};

export function ProblemEditor({
  problem,
  returnTo = "/instructor/content",
  backLabel = "← Back to studio",
}: Props & { backLabel?: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [promptPreview, setPromptPreview] = useState(problem.promptMd);
  const [wikiMd, setWikiMd] = useState(problem.wikiMd);
  const [solutionMd, setSolutionMd] = useState(problem.solutionMd);
  const [choiceLines, setChoiceLines] = useState(() => {
    const lines = problem.choicesLines.split("\n");
    return Array.from({ length: 5 }, (_, i) => lines[i] || "");
  });
  const [choicesPreview, setChoicesPreview] = useState(problem.choicesLines);
  const [answerType, setAnswerType] = useState(problem.answerType);
  const [images, setImages] = useState(problem.imageUrls);
  const [contest, setContest] = useState(problem.contest);
  const [status, setStatus] = useState(problem.status);
  const [topic, setTopic] = useState(problem.topic);
  const [difficulty, setDifficulty] = useState(problem.difficulty);
  const [canonicalPreview, setCanonicalPreview] = useState(
    problem.canonicalAnswer
  );
  const [genCount, setGenCount] = useState(3);
  const [dirty, setDirty] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genMsg, setGenMsg] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedProblem[]>([]);

  async function generateSimilar() {
    setGenLoading(true);
    setGenError(null);
    setGenMsg(null);
    try {
      const res = await fetch("/api/ai/generate-similar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: problem.id,
          count: genCount,
          save: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generate failed");
      setGenerated(Array.isArray(data.problems) ? data.problems : []);
      setGenMsg(
        data.message ||
          `Created ${data.count ?? 0} draft problem(s).`
      );
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Generate failed");
    } finally {
      setGenLoading(false);
    }
  }

  /** Same parsing as student player / updateProblem — one line per choice A–E */
  const previewChoices = (() => {
    if (answerType !== "MULTIPLE_CHOICE") return [];
    return choicesPreview
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((label, i) => ({
        id: String.fromCharCode(65 + i),
        label: label.replace(/^[A-E][).:]\s*/i, ""),
      }));
  })();

  const topics =
    CONTESTS[contest as keyof typeof CONTESTS]?.topics ||
    CONTESTS.MATHEMATICS.topics;

  function onSave(formData: FormData) {
    setMsg(null);
    setErr(null);
    // Keep image list (may have removals)
    formData.set("imageRelsJson", JSON.stringify(images));
    startTransition(async () => {
      const res = await updateProblem(formData);
      if (res && "error" in res && res.error) {
        setErr(res.error);
        return;
      }
      setDirty(false);
      setMsg("Saved — returning…");
      // Back to import review / packet filter / studio (includes #draft-… hash)
      router.push(returnTo);
      router.refresh();
    });
  }

  function removeImage(url: string) {
    setImages((prev) => prev.filter((u) => u !== url));
    setDirty(true);
  }

  const diff = Math.min(5, Math.max(1, difficulty || 1));

  return (
    <div>
      <header className="editor-banner">
        <div className="editor-banner-top">
        <div className="editor-banner-title">
          <p className="page-head-kicker">Content Studio</p>
          <h1>Edit Problem</h1>
          <Link href={returnTo} className="editor-banner-back">
            {backLabel}
          </Link>
          <div className="editor-banner-meta">
            <button
              type="button"
              className="lab-pill lab-pill-sm lab-pill-ghost"
              onClick={() => {
                setStatus(status === "PUBLISHED" ? "DRAFT" : "PUBLISHED");
                setDirty(true);
              }}
            >
              {status === "PUBLISHED" ? "Unpublish" : "Publish"}
            </button>
            <span title={topic || "Topic"} className="inline-flex items-center gap-1.5 text-xs text-[color:var(--lab-dim)]">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path d="M3 2.5h6.2L13 6.3V13.5H3V2.5Z" stroke="currentColor" strokeWidth="1.4" />
                <path d="M8.5 2.8V6.5H12" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              {topic || "Topic"}
            </span>
            <span title={`Difficulty ${diff}`} aria-label={`Difficulty ${diff}`} className="inline-flex items-center gap-1">
              {Array.from({ length: 5 }, (_, i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: i < diff ? "#f3f5fb" : "rgba(255,255,255,0.18)" }}
                />
              ))}
            </span>
          </div>
        </div>
        <div className="editor-banner-actions">
          <button
            type="submit"
            form="problem-editor"
            disabled={pending}
            className={`lab-pill disabled:opacity-50 ${dirty ? "lab-pill-solid" : "lab-pill-ghost"}`}
          >
            {pending ? "Saving…" : "Save"}
          </button>
          <select
            value={genCount}
            onChange={(e) => setGenCount(Number(e.target.value))}
            disabled={genLoading}
            aria-label="How many similar questions to write"
            className="rounded-full border border-white/10 bg-[#0b0b10] px-3 py-1.5 text-sm text-[color:var(--lab-ink)]"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} similar question{n === 1 ? "" : "s"}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={genLoading}
            onClick={() => void generateSimilar()}
            className="lab-pill lab-pill-ghost disabled:opacity-50"
          >
            {genLoading
              ? "Writing…"
              : `Write ${genCount} similar question${genCount === 1 ? "" : "s"}`}
          </button>
          <form action={deleteProblem}>
            <input type="hidden" name="id" value={problem.id} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <button
              type="submit"
              className="lab-pill lab-pill-ghost editor-banner-delete"
              onClick={(e) => {
                if (!confirm("Delete this problem?")) e.preventDefault();
              }}
            >
              Delete
            </button>
          </form>
          {err && <p className="text-sm text-[#fb7185]">{err}</p>}
          {msg && <p className="text-sm text-[#6ee7b7]">{msg}</p>}
          {genError && <p className="text-sm text-[#fb7185]">{genError}</p>}
          {genMsg && <p className="text-xs text-[color:var(--lab-dim)]">{genMsg}</p>}
        </div>
        </div>
      </header>

      <div className="editor-body space-y-6">
      {!!generated.length && (
        <div className="studio-well space-y-3">
          {generated.map((g, i) => (
            <div key={g.id || i} className="rounded-xl border border-white/10 px-3 py-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wide text-[color:var(--lab-faint)]">
                <span>Draft</span>
                <span>{g.topic}</span>
                <span>{g.canonicalAnswer || "—"}</span>
                {g.id && (
                  <Link href={`/instructor/content/problems/${g.id}`} className="lab-pill lab-pill-sm lab-pill-solid ml-auto normal-case tracking-normal">
                    Edit
                  </Link>
                )}
              </div>
              <MathText variant="dark" className="text-sm">{g.promptMd}</MathText>
            </div>
          ))}
        </div>
      )}

      <form
        id="problem-editor"
        action={onSave}
        className="studio-well space-y-4"
        onInput={() => setDirty(true)}
      >
        <input type="hidden" name="id" value={problem.id} />

        <RichProblemEditor
          name="promptMd"
          label="Question"
          hint="Put the cursor where the image or table should go, then use Image or Table."
          problemId={problem.id}
          onImage={(url) => setImages((prev) => (prev.includes(url) ? prev : [...prev, url]))}
          value={promptPreview}
          onChange={(value) => {
            setPromptPreview(value);
            setDirty(true);
          }}
        />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Answer type</span>
          <select
            name="answerType"
            value={answerType}
            onChange={(e) => {
              setAnswerType(e.target.value);
              setDirty(true);
            }}
            className="w-full max-w-xs rounded-xl border px-3 py-2"
          >
            <option value="MULTIPLE_CHOICE">Multiple choice</option>
            <option value="NUMBER">Number</option>
            <option value="EXPRESSION">Expression</option>
            <option value="TEXT">Written answer</option>
          </select>
        </label>

        {answerType === "MULTIPLE_CHOICE" ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[color:var(--lab-ink)]">
              Choices. Mark the correct one.
            </legend>
            {choiceLines.map((line, i) => {
              const letter = String.fromCharCode(65 + i);
              const on = canonicalPreview.trim().toUpperCase() === letter;
              return (
                <label key={letter} className={`editor-choice-row${on ? " is-correct" : ""}`}>
                  <input
                    type="radio"
                    name="correct-choice"
                    checked={on}
                    onChange={() => {
                      setCanonicalPreview(letter);
                      setDirty(true);
                    }}
                  />
                  <span>{letter}</span>
                  <input
                    value={line}
                    onChange={(e) => {
                      const next = choiceLines.slice();
                      next[i] = e.target.value;
                      setChoiceLines(next);
                      setChoicesPreview(next.join("\n"));
                      setDirty(true);
                    }}
                    aria-label={`Choice ${letter}`}
                  />
                </label>
              );
            })}
            <input type="hidden" name="choices" value={choiceLines.join("\n")} />
          </fieldset>
        ) : (
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Correct answer</span>
            <input
              value={canonicalPreview}
              onChange={(e) => {
                setCanonicalPreview(e.target.value);
                setDirty(true);
              }}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
        )}
        <input type="hidden" name="canonicalAnswer" value={canonicalPreview} />


        <details className="editor-categories">
          <summary>Where this problem fits</summary>
          <div className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Contest</span>
            <select
              name="contest"
              value={contest}
              onChange={(e) => {
                setContest(e.target.value);
                setDirty(true);
              }}
              className="w-full rounded-xl border px-3 py-2"
            >
              <option value="MATHEMATICS">Mathematics</option>
              <option value="NUMBER_SENSE">Number Sense</option>
              <option value="CALCULATOR">Calculator</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Topic</span>
            <select
              name="topic"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setDirty(true);
              }}
              className="w-full rounded-xl border px-3 py-2"
            >
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              {problem.topic && !topics.includes(problem.topic) && (
                <option value={problem.topic}>{problem.topic}</option>
              )}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Subtopic</span>
            <input
              name="subtopic"
              defaultValue={problem.subtopic}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Status</span>
            <select
              name="status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setDirty(true);
              }}
              className="w-full rounded-xl border px-3 py-2"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="REVIEW">REVIEW</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Difficulty (1–5)</span>
            <input
              name="difficulty"
              type="number"
              min={1}
              max={5}
              value={difficulty}
              onChange={(e) => {
                setDifficulty(Number(e.target.value) || 1);
                setDirty(true);
              }}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Tolerance (numbers)</span>
            <input
              name="tolerance"
              type="number"
              step="any"
              defaultValue={problem.tolerance}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Source meet</span>
            <input
              name="sourceMeet"
              defaultValue={problem.sourceMeet}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Source year</span>
            <input
              name="sourceYear"
              type="number"
              defaultValue={problem.sourceYear ?? ""}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Source problem #</span>
            <input
              name="sourceProblemNumbers"
              defaultValue={problem.sourceProblemNumbers}
              placeholder="12 or 1-2"
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Stem group id</span>
            <input
              name="stemGroupId"
              defaultValue={problem.stemGroupId}
              placeholder="stem-1-2"
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Tags (comma-separated)</span>
            <input
              name="tags"
              defaultValue={problem.tags}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>
        </div>
          </div>
        </details>
        <RichProblemEditor
          problemId={problem.id}
          onImage={(url) => setImages((prev) => (prev.includes(url) ? prev : [...prev, url]))}
          name="solutionMd"
          label="Solution"
          hint="How the answer is reached. Students can see this after they answer."
          value={solutionMd}
          onChange={(value) => {
            setSolutionMd(value);
            setDirty(true);
          }}
        />

        <RichProblemEditor
          problemId={problem.id}
          onImage={(url) => setImages((prev) => (prev.includes(url) ? prev : [...prev, url]))}
          name="wikiMd"
          label="Student help"
          hint="A short how-to the student can open: the idea, the steps, and what to watch for."
          value={wikiMd}
          onChange={(value) => {
            setWikiMd(value);
            setDirty(true);
          }}
        />

        <label className="block text-sm">
          <span className="mb-1 block font-medium">Rubric / instructor hints</span>
          <textarea
            name="rubricHints"
            rows={2}
            defaultValue={problem.rubricHints}
            className="w-full rounded-xl border px-3 py-2 text-sm"
          />
        </label>

        <div className="space-y-2">
          <p className="text-sm font-medium">Images</p>
          <div className="flex flex-wrap gap-3">
            {images.map((src) => (
              <div key={src} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt=""
                  className="max-h-36 rounded-lg border object-contain"
                />
                <button
                  type="button"
                  onClick={() => removeImage(src)}
                  className="absolute right-1 top-1 rounded bg-rose-600 px-1.5 text-xs text-white"
                >
                  ×
                </button>
              </div>
            ))}
            {!images.length && (
              <p className="text-xs text-slate-500">No images attached.</p>
            )}
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Upload more images</span>
            <input
              name="images"
              type="file"
              accept="image/*"
              multiple
              className="block w-full text-xs"
            />
          </label>
        </div>

      </form>
      <section className="editor-preview">
        <p className="editor-banner-label">Live preview</p>
        {!!images.length && (
          <div className="mb-3 flex flex-wrap gap-2">
            {images.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className="max-h-28 max-w-full object-contain" />
            ))}
          </div>
        )}
        <MathText className="text-lg">{promptPreview}</MathText>
        <div className="mt-4 space-y-2">
          {answerType === "MULTIPLE_CHOICE" ? (
            previewChoices.length ? (
              previewChoices.map((c) => {
                const isKey =
                  canonicalPreview.trim().toUpperCase() === c.id ||
                  canonicalPreview.trim() === c.label.trim();
                return (
                  <div
                    key={c.id}
                    className={`flex gap-2 text-sm ${isKey ? "editor-banner-key" : "text-[color:var(--lab-dim)]"}`}
                  >
                    <span className={`font-medium ${isKey ? "" : "text-[color:var(--lab-ink)]"}`}>{c.id}.</span>
                    <MathText className="flex-1 text-sm">{c.label}</MathText>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[color:var(--lab-dim)]">Add choices to preview A–E.</p>
            )
          ) : (
            <p className={`font-mono text-sm ${canonicalPreview ? "editor-banner-key" : "text-[color:var(--lab-dim)]"}`}>
              {canonicalPreview || "No answer yet"}
            </p>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
