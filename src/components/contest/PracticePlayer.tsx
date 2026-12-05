"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MathText } from "@/components/math/MathText";
import { TutorPanel } from "@/components/ai/TutorPanel";
import { LearnHelpPanel } from "@/components/contest/LearnHelpPanel";
import { QuestionWiki } from "@/components/contest/QuestionWiki";
import { SessionResultsHero } from "@/components/contest/SessionResultsHero";
import { DrillMissedButton } from "@/components/contest/DrillMissedButton";
import { useFeedbackContext } from "@/components/feedback/FeedbackProvider";
import { formatDuration } from "@/lib/utils";

type PracticeMode = "LEARN" | "DRILL" | "SPEED" | "CONTEST";

/** Settings needed to return to train hub or restart the same practice */
export type SessionRetrySettings = {
  contest: string;
  contestPath: string;
  mode: PracticeMode;
  topics: string[];
  problemCount: number;
  timeLimitSec: number | null;
};

const MODE_LABEL: Record<PracticeMode, string> = {
  LEARN: "Learn",
  DRILL: "Drill",
  SPEED: "Speed",
  CONTEST: "Full test",
};

export type PlayerProblem = {
  id: string;
  position: number;
  promptMd: string;
  answerType: string;
  choices?: { id: string; label: string }[];
  topic?: string;
  imageUrls?: string[];
  wikiMd?: string;
  wikiAvgStars?: number;
  wikiRatingCount?: number;
  wikiMyStars?: number | null;
};

export type ScoreReport = {
  totalScore: number;
  maxPossible: number;
  correctCount: number;
  wrongCount: number;
  skipCount: number;
  attemptedCount: number;
};

type ContestThemeUi = {
  badge: string;
  orb: string;
  jumpActive: string;
  jumpFilled: string;
  soft: string;
};

type Props = {
  sessionId: string;
  mode: PracticeMode;
  contestName: string;
  problems: PlayerProblem[];
  endsAt?: string | null;
  allowTutor: boolean;
  /** Instructor-picked contest (subcourse) theme from course settings */
  contestTheme?: ContestThemeUi | null;
  /** Hydrate results if the session was already submitted (e.g. timer / refresh) */
  initialReport?: ScoreReport | null;
  initialAnswers?: Record<string, string>;
  initialFeedback?: Record<
    string,
    { correct: boolean; points: number; solutionMd?: string }
  >;
  /** Best score before this session (same contest + mode) for high-score celebrate */
  previousBestScore?: number | null;
  /** For review nav: back to train / try again with same settings */
  retrySettings?: SessionRetrySettings | null;
};

export function PracticePlayer({
  sessionId,
  mode,
  contestName,
  problems,
  endsAt,
  allowTutor,
  contestTheme,
  initialReport = null,
  initialAnswers,
  initialFeedback,
  previousBestScore = null,
  retrySettings = null,
}: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>(
    () => initialAnswers ?? {}
  );
  const [feedback, setFeedback] = useState<
    Record<string, { correct: boolean; points: number; solutionMd?: string }>
  >(() => initialFeedback ?? {});
  const [submitting, setSubmitting] = useState(false);
  const [report, setReport] = useState<ScoreReport | null>(
    () => initialReport ?? null
  );
  const [remaining, setRemaining] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const answerInputRef = useRef<HTMLInputElement>(null);
  const answersRef = useRef(answers);
  const submittingRef = useRef(false);
  const reportRef = useRef(report);
  const { setPageContext, clearPageContext } = useFeedbackContext();

  answersRef.current = answers;
  reportRef.current = report;

  const current = problems[index];
  const isContest = mode === "CONTEST" || mode === "SPEED";
  const isTypedAnswer =
    !!current &&
    !(current.answerType === "MULTIPLE_CHOICE" && current.choices?.length);

  useEffect(() => {
    if (!current) {
      clearPageContext();
      return;
    }
    setPageContext({
      problemId: current.id,
      answerType: current.answerType,
      promptPreview: current.promptMd.slice(0, 500),
      sessionId,
      contest: contestName,
      mode,
    });
    return () => clearPageContext();
  }, [
    current,
    sessionId,
    contestName,
    mode,
    setPageContext,
    clearPageContext,
  ]);

  // Auto-focus typed answer box when landing on a problem
  useEffect(() => {
    if (!isTypedAnswer || report) return;
    const id = window.requestAnimationFrame(() => {
      const el = answerInputRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [current?.id, isTypedAnswer, report]);

  const answeredCount = useMemo(
    () => problems.filter((p) => (answers[p.id] || "").trim()).length,
    [answers, problems]
  );

  async function saveAnswer(problemId: string, raw: string, gradeNow: boolean) {
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId,
          rawAnswer: raw,
          gradeNow: gradeNow && !isContest,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      if (data.feedback) {
        setFeedback((f) => ({ ...f, [problemId]: data.feedback }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    }
  }

  const finalize = useCallback(
    async (auto = false) => {
      if (submittingRef.current || reportRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      if (auto) setTimedOut(true);
      setError(null);
      try {
        const latest = answersRef.current;
        // flush latest answers before grade
        for (const p of problems) {
          const raw = latest[p.id] || "";
          await fetch(`/api/sessions/${sessionId}/answer`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              problemId: p.id,
              rawAnswer: raw,
              gradeNow: false,
            }),
          });
        }
        const res = await fetch(`/api/sessions/${sessionId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ auto }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Submit failed");
        const score = normalizeScoreReport(data.score);
        setReport(score);
        reportRef.current = score;
        if (data.perProblemFeedback) {
          setFeedback(data.perProblemFeedback);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Submit failed");
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }
      submittingRef.current = false;
      setSubmitting(false);
    },
    [problems, sessionId]
  );

  // Timer: at 0:00 auto-submit and jump to results
  useEffect(() => {
    if (!endsAt || report) return;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const ms = new Date(endsAt).getTime() - Date.now();
      setRemaining(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0) {
        void finalize(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [endsAt, finalize, report]);

  if (report) {
    return (
      <div className="space-y-6">
        <SessionResultsHero
          modeLabel={autoLabel(mode)}
          contestName={contestName}
          timedOut={timedOut}
          report={report}
          previousBest={previousBestScore}
          contestTheme={contestTheme}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app"
            className="lab-pill lab-pill-ghost"
          >
            Back to Today
          </Link>
          <DrillMissedButton
            contest={retrySettings?.contest || ""}
            problemIds={problems
              .filter((p) => feedback[p.id] && feedback[p.id].correct === false)
              .map((p) => p.id)}
            className="lab-pill lab-pill-solid disabled:opacity-50"
          />
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900">Review</h3>
            <ReviewNav
              mode={mode}
              retrySettings={retrySettings}
              problems={problems}
              retrying={retrying}
              onTryAgain={async () => {
                if (!retrySettings || retrying) return;
                setRetrying(true);
                setError(null);
                try {
                  const body: Record<string, unknown> = {
                    contest: retrySettings.contest,
                    mode: retrySettings.mode,
                    problemCount: retrySettings.problemCount,
                  };
                  if (retrySettings.topics.length) {
                    body.topics = retrySettings.topics;
                  }
                  if (
                    retrySettings.timeLimitSec != null &&
                    retrySettings.timeLimitSec > 0
                  ) {
                    body.timeLimitSec = retrySettings.timeLimitSec;
                  } else if (
                    retrySettings.mode === "LEARN" ||
                    retrySettings.mode === "DRILL"
                  ) {
                    body.timeLimitSec = null;
                  }
                  const res = await fetch("/api/sessions/start", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Could not restart");
                  router.push(data.redirect);
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Could not start again"
                  );
                  setRetrying(false);
                }
              }}
            />
          </div>
          {error ? (
            <p className="text-sm text-rose-600" role="alert">
              {error}
            </p>
          ) : null}
          {problems.map((p) => {
            const fb = feedback[p.id];
            return (
              <div
                key={p.id}
                className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide">
                  <span className="text-slate-500">
                    #{p.position + 1}
                    {p.topic ? ` · ${p.topic}` : ""}
                  </span>
                  <span
                    className={
                      fb?.correct
                        ? "text-emerald-200"
                        : answers[p.id]
                          ? "text-rose-200"
                          : "text-slate-400"
                    }
                  >
                    {fb?.correct
                      ? `Correct (+${fb.points})`
                      : answers[p.id]
                        ? `Incorrect (${fb?.points ?? 0})`
                        : "Blank"}
                  </span>
                </div>
                <ProblemImages urls={p.imageUrls} />
                <MathText>{p.promptMd}</MathText>
                <p className="text-sm text-slate-600">
                  Your answer:{" "}
                  <strong>{answers[p.id] || "—"}</strong>
                </p>
                {fb?.solutionMd && (
                  <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3 text-sm break-words [&_.math-text]:max-w-full [&_.katex-display]:max-w-full [&_.katex-display]:overflow-x-auto">
                    <p className="mb-1 font-semibold text-slate-700">Solution</p>
                    <MathText>{fb.solutionMd}</MathText>
                  </div>
                )}
                <QuestionWiki
                  problemId={p.id}
                  wikiMd={p.wikiMd}
                  topic={p.topic}
                  wikiRating={{
                    avgStars: p.wikiAvgStars ?? 0,
                    ratingCount: p.wikiRatingCount ?? 0,
                    myStars: p.wikiMyStars ?? null,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (!current) {
    return <p className="text-slate-600">No problems in this session.</p>;
  }

  const fb = feedback[current.id];
  const modeLabel = MODE_LABEL[mode];
  const jumpActive =
    contestTheme?.jumpActive ||
    (mode === "LEARN"
      ? "bg-emerald-500 text-white"
      : mode === "DRILL"
        ? "bg-sky-500 text-white"
        : mode === "SPEED"
          ? "bg-amber-500 text-white"
          : "bg-violet-500 text-white");
  const jumpFilled =
    contestTheme?.jumpFilled ||
    (mode === "LEARN"
      ? "bg-emerald-500/20 text-emerald-100"
      : mode === "DRILL"
        ? "bg-sky-500/20 text-sky-100"
        : mode === "SPEED"
          ? "bg-amber-500/20 text-amber-100"
          : "bg-violet-500/20 text-violet-100");
  const badgeTone =
    contestTheme?.badge ||
    (mode === "LEARN"
      ? "text-emerald-300"
      : mode === "DRILL"
        ? "text-sky-300"
        : mode === "SPEED"
          ? "text-amber-300"
          : "text-violet-300");
  const orbClass = contestTheme?.orb || "bg-indigo-400/20";

  return (
    <div className="space-y-3">
      {/* Slim session bar — contest (subcourse) theme from course settings */}
      <div
        className={`overflow-hidden rounded-xl border border-slate-800/40 shadow-md shadow-slate-900/10`}
      >
        <div className="hero-grid relative">
          <div
            className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl ${orbClass}`}
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] ${badgeTone}`}
              >
                <span className="h-1 w-1 rounded-full bg-current opacity-80" />
                {modeLabel}
              </span>
              <span className="truncate text-sm font-semibold text-white">
                {contestName}
              </span>
              <span className="text-white/30">·</span>
              <span className="text-sm tabular-nums text-white/80">
                <span className="font-bold text-white">{index + 1}</span>
                <span className="text-white/45">/{problems.length}</span>
              </span>
              <span className="text-[11px] text-white/45">
                {answeredCount} answered
              </span>
              {remaining != null && (
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                    remaining < 60
                      ? "bg-rose-500/25 text-rose-200"
                      : "bg-white/10 text-amber-200"
                  }`}
                >
                  {formatDuration(remaining)}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => finalize(false)}
              className="lab-pill lab-pill-sm lab-pill-solid shrink-0 disabled:opacity-50"
            >
              {submitting ? "Submitting…" : "Submit"}
            </button>
          </div>
          {/* Flat problem jump — numbers only, no topic labels */}
          <div className="relative z-10 border-t border-white/10 px-3 py-1.5 sm:px-3.5">
            <div className="flex flex-wrap gap-1">
              {problems.map((p, i) => {
                const filled = !!(answers[p.id] || "").trim();
                const active = i === index;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    className={`btn-live min-w-[1.65rem] rounded px-1 py-0.5 text-[11px] font-bold tabular-nums ${
                      active
                        ? jumpActive
                        : filled
                          ? jumpFilled
                          : "bg-white/10 text-white/60 hover:bg-white/15"
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {isContest && endsAt && remaining != null && remaining > 0 ? (
        <p className="text-[11px] text-amber-100/90">
          Timer live · auto-submits when time runs out
        </p>
      ) : null}
      {submitting && !report ? (
        <p className="rounded-lg border border-amber-300/25 bg-amber-400/10 px-3 py-2 text-sm font-medium text-amber-100">
          {timedOut
            ? "Time’s up — submitting your quiz and loading results…"
            : "Submitting…"}
        </p>
      ) : null}

      <div
        className={`grid gap-4 ${
          mode === "LEARN" || allowTutor
            ? "lg:grid-cols-[1fr_minmax(320px,400px)]"
            : ""
        }`}
      >
        <div className="studio-well">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>
              Problem {index + 1}
              <span className="font-normal text-slate-400">
                {" "}
                of {problems.length}
              </span>
            </span>
            {current.topic ? (
              <span
                className="rounded-full border border-white/10 bg-white/[0.08] px-2.5 py-1 text-[var(--lab-dim,#c8c9ce)] normal-case tracking-normal"
              >
                {current.topic}
              </span>
            ) : null}
          </div>
          <ProblemImages urls={current.imageUrls} />
          <MathText className="text-lg">{current.promptMd}</MathText>

          <div className="mt-6 space-y-3">
            {current.answerType === "MULTIPLE_CHOICE" && current.choices ? (
              <div className="space-y-2">
                {current.choices.map((c) => (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition ${
                      answers[current.id] === c.id
                        ? "border-white/40 bg-white/10"
                        : "border-white/10 hover:border-white/20"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q-${current.id}`}
                      className="mt-1"
                      checked={answers[current.id] === c.id}
                      onChange={() => {
                        setAnswers((a) => ({ ...a, [current.id]: c.id }));
                        void saveAnswer(current.id, c.id, mode === "LEARN");
                      }}
                    />
                    <span className="font-semibold text-slate-700">{c.id}.</span>
                    <MathText className="flex-1">{c.label}</MathText>
                  </label>
                ))}
              </div>
            ) : (
              <div>
                <label
                  htmlFor={`answer-${current.id}`}
                  className="text-sm font-medium text-slate-700"
                >
                  Your answer
                </label>
                <input
                  id={`answer-${current.id}`}
                  ref={answerInputRef}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 font-mono text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
                  value={answers[current.id] || ""}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, [current.id]: e.target.value }))
                  }
                  onBlur={() =>
                    void saveAnswer(
                      current.id,
                      answers[current.id] || "",
                      mode === "LEARN"
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    const raw = answers[current.id] || "";
                    void saveAnswer(current.id, raw, mode === "LEARN");
                    if (index < problems.length - 1) {
                      setIndex((i) => Math.min(problems.length - 1, i + 1));
                    }
                  }}
                  placeholder={
                    current.answerType === "NUMBER"
                      ? "Number"
                      : "Expression or value"
                  }
                  autoComplete="off"
                  enterKeyHint="next"
                />
                {mode === "LEARN" && (
                  <button
                    type="button"
                    className="mt-2 text-sm font-medium underline decoration-white/25 underline-offset-2"
                    onClick={() =>
                      void saveAnswer(
                        current.id,
                        answers[current.id] || "",
                        true
                      )
                    }
                  >
                    Check answer
                  </button>
                )}
              </div>
            )}

            {fb && mode === "LEARN" && (
              <div className="space-y-2">
                <div
                  className={`rounded-xl px-3 py-2 text-sm font-medium ${
                    fb.correct
                      ? "border border-emerald-300/25 bg-emerald-400/10 text-emerald-100"
                      : "border border-rose-300/25 bg-rose-400/10 text-rose-100"
                  }`}
                >
                  {fb.correct
                    ? "Correct!"
                    : "Not quite — try again or use the wiki / tutor before peeking at the solution."}
                </div>
                {fb.solutionMd ? (
                  <RevealableSolution
                    key={current.id}
                    solutionMd={fb.solutionMd}
                  />
                ) : null}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="lab-pill lab-pill-ghost disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={index >= problems.length - 1}
              onClick={() =>
                setIndex((i) => Math.min(problems.length - 1, i + 1))
              }
              className="lab-pill lab-pill-solid disabled:opacity-40"
            >
              Next
            </button>
          </div>

          {error && (
            <p className="mt-3 text-sm text-rose-600" role="alert">
              {error}
            </p>
          )}
        </div>

        {mode === "LEARN" ? (
          <LearnHelpPanel
            problemId={current.id}
            problemPrompt={current.promptMd}
            studentAttempt={answers[current.id]}
            wikiMd={current.wikiMd}
            topic={current.topic}
            allowTutor={allowTutor}
            wikiRating={{
              avgStars: current.wikiAvgStars ?? 0,
              ratingCount: current.wikiRatingCount ?? 0,
              myStars: current.wikiMyStars ?? null,
            }}
          />
        ) : allowTutor ? (
          <aside>
            <TutorPanel
              problemId={current.id}
              problemPrompt={current.promptMd}
              studentAttempt={answers[current.id]}
              defaultOpen={false}
            />
          </aside>
        ) : null}
      </div>
    </div>
  );
}

function autoLabel(mode: string) {
  if (mode === "CONTEST") return "Practice test";
  if (mode === "SPEED") return "Speed drill";
  if (mode === "LEARN") return "Learn session";
  return "Drill";
}

/** Learn-mode solution: blurred until student chooses to reveal (full height when open). */
function RevealableSolution({ solutionMd }: { solutionMd: string }) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-3 py-2">
        <p className="text-sm font-semibold text-slate-700">Solution</p>
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className="lab-pill lab-pill-sm lab-pill-ghost"
        >
          {revealed ? "Hide" : "Show solution"}
        </button>
      </div>
      {revealed ? (
        <div className="px-3 py-3 text-sm break-words [&_.math-text]:max-w-full [&_.katex-display]:max-w-full [&_.katex-display]:overflow-x-auto">
          <MathText>{solutionMd}</MathText>
        </div>
      ) : (
        <div className="relative min-h-[10.5rem] px-3 py-4">
          {/* Soft spoiler backdrop — fixed min height so CTA is never clipped */}
          <div
            className="pointer-events-none select-none opacity-40 blur-[6px] sm:blur-[7px]"
            aria-hidden
          >
            <div className="space-y-2 text-sm text-slate-500">
              <p className="h-3 w-11/12 rounded bg-slate-200/90" />
              <p className="h-3 w-4/5 rounded bg-slate-200/80" />
              <p className="h-3 w-10/12 rounded bg-slate-200/90" />
              <p className="h-3 w-2/3 rounded bg-slate-200/70" />
              <p className="h-3 w-5/6 rounded bg-slate-200/80" />
            </div>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#0b0b10]/90 px-4 text-center">
            <p className="max-w-[17rem] text-xs font-medium leading-relaxed text-slate-600">
              Try the wiki or tutor first. Reveal only if you need the full
              worked solution.
            </p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="lab-pill lab-pill-sm lab-pill-solid"
            >
              Reveal solution
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReviewNav({
  mode,
  retrySettings,
  problems,
  retrying,
  onTryAgain,
}: {
  mode: PracticeMode;
  retrySettings: SessionRetrySettings | null;
  problems: PlayerProblem[];
  retrying: boolean;
  onTryAgain: () => void;
}) {
  const topicsFromProblems = useMemo(() => {
    const set = new Set<string>();
    for (const p of problems) {
      if (p.topic?.trim()) set.add(p.topic.trim());
    }
    return [...set];
  }, [problems]);

  // Prefer session topic filter; fall back to unique problem topics only for labels
  const filterTopics = retrySettings?.topics ?? [];
  const topics = filterTopics.length ? filterTopics : topicsFromProblems;

  const trainHref = retrySettings
    ? `/app/train/${retrySettings.contestPath}`
    : "/app/contests";

  const singleTopic = topics.length === 1 ? topics[0] : null;
  const backLabel = singleTopic
    ? `Back to ${singleTopic}`
    : filterTopics.length > 1
      ? "Back to topics"
      : "Back to train";

  // Deep-link train setup only when the session had an explicit topic filter
  const backHref =
    retrySettings && filterTopics.length > 0 && mode !== "CONTEST"
      ? `${trainHref}?mode=${mode}&topics=${encodeURIComponent(filterTopics.join(","))}&count=${retrySettings.problemCount}${
          retrySettings.timeLimitSec
            ? `&minutes=${Math.max(1, Math.round(retrySettings.timeLimitSec / 60))}`
            : "&minutes=0"
        }`
      : trainHref;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href="/app"
        className="lab-pill lab-pill-sm lab-pill-ghost"
      >
        ← Today
      </Link>
      <Link
        href={backHref}
        className="lab-pill lab-pill-sm lab-pill-ghost"
      >
        {backLabel}
      </Link>
      {retrySettings && mode !== "CONTEST" ? (
        <button
          type="button"
          disabled={retrying}
          onClick={onTryAgain}
          className="lab-pill lab-pill-sm lab-pill-solid disabled:opacity-50"
        >
          {retrying ? "Starting…" : "Try again"}
        </button>
      ) : retrySettings && mode === "CONTEST" ? (
        <button
          type="button"
          disabled={retrying}
          onClick={onTryAgain}
          className="lab-pill lab-pill-sm lab-pill-solid disabled:opacity-50"
        >
          {retrying ? "Starting…" : "New full test"}
        </button>
      ) : null}
    </div>
  );
}

function normalizeScoreReport(raw: Partial<ScoreReport> | null | undefined): ScoreReport {
  return {
    totalScore: Number(raw?.totalScore ?? 0),
    maxPossible: Number(raw?.maxPossible ?? 0),
    correctCount: Number(raw?.correctCount ?? 0),
    wrongCount: Number(raw?.wrongCount ?? 0),
    skipCount: Number(raw?.skipCount ?? 0),
    attemptedCount: Number(raw?.attemptedCount ?? 0),
  };
}

function ProblemImages({ urls }: { urls?: string[] }) {
  if (!urls?.length) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      {urls.map((src) => (
        <ExpandableFigure key={src} src={src} />
      ))}
    </div>
  );
}

function ExpandableFigure({ src }: { src: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group max-w-full cursor-zoom-in border-0 bg-transparent p-0"
        aria-label="Expand figure"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Problem figure"
          className="max-h-56 max-w-full object-contain transition group-hover:opacity-90"
        />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 ml-backdrop-in"
          role="dialog"
          aria-label="Figure preview"
          onClick={() => setOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="Problem figure enlarged"
            className="max-h-[90vh] max-w-[95vw] object-contain ml-modal-in"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            className="lab-pill lab-pill-solid absolute right-4 top-4"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>
      )}
    </>
  );
}
