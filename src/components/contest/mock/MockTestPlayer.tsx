"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SessionResultsHero } from "@/components/contest/SessionResultsHero";
import type {
  ScoreReport,
  SessionRetrySettings,
} from "@/components/contest/PracticePlayer";
import { useFeedbackContext } from "@/components/feedback/FeedbackProvider";
import type { MockAssemblyMeta } from "@/lib/mock-assembly";
import { formatDuration } from "@/lib/utils";
import { MockBooklet, type MockProblem } from "./MockBooklet";
import { MockJumpMap } from "./MockJumpMap";
import { MockPreflight } from "./MockPreflight";
import { useExamMode } from "./useExamMode";
import { NsExamLock } from "@/components/contest/NsExamLock";
import { DrillMissedButton } from "@/components/contest/DrillMissedButton";

type ContestThemeUi = {
  badge: string;
  orb: string;
  jumpActive: string;
  jumpFilled: string;
  soft: string;
};

type Props = {
  sessionId: string;
  contest: string;
  contestName: string;
  problems: MockProblem[];
  endsAt?: string | null;
  meta: MockAssemblyMeta | null;
  timeLimitSec: number;
  scoringLine: string;
  initialReport?: ScoreReport | null;
  initialAnswers?: Record<string, string>;
  initialVoided?: Record<string, boolean>;
  initialFeedback?: Record<
    string,
    { correct: boolean; points: number; solutionMd?: string }
  >;
  previousBestScore?: number | null;
  retrySettings?: SessionRetrySettings | null;
  contestTheme?: ContestThemeUi | null;
};

function normalizeScoreReport(raw: unknown): ScoreReport {
  const s = (raw || {}) as Partial<ScoreReport>;
  return {
    totalScore: Number(s.totalScore ?? 0),
    maxPossible: Number(s.maxPossible ?? 0),
    correctCount: Number(s.correctCount ?? 0),
    wrongCount: Number(s.wrongCount ?? 0),
    skipCount: Number(s.skipCount ?? 0),
    attemptedCount: Number(s.attemptedCount ?? 0),
  };
}

export function MockTestPlayer({
  sessionId,
  contest,
  contestName,
  problems,
  endsAt: initialEndsAt,
  meta: initialMeta,
  timeLimitSec,
  scoringLine,
  initialReport = null,
  initialAnswers,
  initialVoided,
  initialFeedback,
  previousBestScore = null,
  retrySettings = null,
  contestTheme,
}: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(
    () => initialAnswers ?? {}
  );
  const [voided, setVoided] = useState<Record<string, boolean>>(
    () => initialVoided ?? {}
  );
  const [feedback, setFeedback] = useState(
    () => initialFeedback ?? {}
  );
  const [report, setReport] = useState<ScoreReport | null>(
    () => initialReport ?? null
  );
  const [endsAt, setEndsAt] = useState<string | null>(
    () => initialEndsAt ?? null
  );
  const [meta, setMeta] = useState(initialMeta);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  useExamMode(true);

  const answersRef = useRef(answers);
  const voidedRef = useRef(voided);
  const submittingRef = useRef(false);
  const reportRef = useRef(report);
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  answersRef.current = answers;
  voidedRef.current = voided;
  reportRef.current = report;

  const { setPageContext, clearPageContext } = useFeedbackContext();
  // If endsAt is null and not submitted, show preflight
  const showPreflight = !report && !endsAt;

  const answeredCount = useMemo(
    () =>
      problems.filter(
        (p) => (answers[p.id] || "").trim() || voided[p.id]
      ).length,
    [answers, voided, problems]
  );

  useEffect(() => {
    const p = problems[activeIndex];
    if (!p || report) {
      clearPageContext();
      return;
    }
    setPageContext({
      problemId: p.id,
      answerType: p.answerType,
      promptPreview: p.promptMd.slice(0, 500),
      sessionId,
      contest: contestName,
      mode: "CONTEST",
    });
    return () => clearPageContext();
  }, [
    activeIndex,
    problems,
    report,
    sessionId,
    contestName,
    setPageContext,
    clearPageContext,
  ]);

  // Leave-page warning
  useEffect(() => {
    if (report || showPreflight) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [report, showPreflight]);

  const flushAnswer = useCallback(
    async (problemId: string, raw: string, isVoid = false) => {
      try {
        const res = await fetch(`/api/sessions/${sessionId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            problemId,
            rawAnswer: isVoid ? "" : raw,
            gradeNow: false,
            voided: isVoid,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.error) setError(String(data.error));
        }
      } catch {
        /* network — local state still holds answers for final flush */
      }
    },
    [sessionId]
  );

  const scheduleSave = useCallback(
    (problemId: string, raw: string) => {
      if (saveTimers.current[problemId]) {
        clearTimeout(saveTimers.current[problemId]);
      }
      saveTimers.current[problemId] = setTimeout(() => {
        void flushAnswer(problemId, raw, false);
      }, 400);
    },
    [flushAnswer]
  );

  const onAnswer = useCallback(
    (problemId: string, raw: string) => {
      setAnswers((a) => ({ ...a, [problemId]: raw }));
      setVoided((v) => {
        if (!v[problemId]) return v;
        const next = { ...v };
        delete next[problemId];
        return next;
      });
      scheduleSave(problemId, raw);
    },
    [scheduleSave]
  );

  const onVoid = useCallback(
    (problemId: string) => {
      setAnswers((a) => ({ ...a, [problemId]: "" }));
      setVoided((v) => ({ ...v, [problemId]: true }));
      void flushAnswer(problemId, "", true);
    },
    [flushAnswer]
  );

  const finalize = useCallback(
    async (auto = false) => {
      if (submittingRef.current || reportRef.current) return;
      if (!auto) {
        const blank = problems.filter(
          (p) =>
            !(answersRef.current[p.id] || "").trim() &&
            !voidedRef.current[p.id]
        ).length;
        if (blank > 0) {
          const ok = window.confirm(
            `${blank} blank${blank === 1 ? "" : "s"} remaining. Submit anyway?`
          );
          if (!ok) return;
        }
      }
      submittingRef.current = true;
      setSubmitting(true);
      if (auto) setTimedOut(true);
      setError(null);
      try {
        // flush pending debounces
        for (const t of Object.values(saveTimers.current)) clearTimeout(t);
        saveTimers.current = {};

        const latest = answersRef.current;
        const voids = voidedRef.current;
        for (const p of problems) {
          if (voids[p.id]) {
            await fetch(`/api/sessions/${sessionId}/answer`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                problemId: p.id,
                rawAnswer: "",
                voided: true,
                gradeNow: false,
              }),
            });
          } else {
            await fetch(`/api/sessions/${sessionId}/answer`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                problemId: p.id,
                rawAnswer: latest[p.id] || "",
                gradeNow: false,
              }),
            });
          }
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
        if (data.perProblemFeedback) setFeedback(data.perProblemFeedback);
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

  // Timer
  useEffect(() => {
    if (!endsAt || report) return;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const ms = new Date(endsAt).getTime() - Date.now();
      setRemaining(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0) void finalize(true);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [endsAt, finalize, report]);

  async function beginMock() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/begin`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not begin");
      setEndsAt(
        data.endsAt
          ? typeof data.endsAt === "string"
            ? data.endsAt
            : new Date(data.endsAt).toISOString()
          : null
      );
      setMeta((m) => (m ? { ...m, pendingStart: false } : m));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not begin");
    } finally {
      setStarting(false);
    }
  }

  function jumpTo(index: number) {
    setActiveIndex(index);
    const el = document.getElementById(`mock-q-${index + 1}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    const input = document.getElementById(`ans-${problems[index]?.id}`);
    if (input instanceof HTMLElement) {
      window.setTimeout(() => input.focus(), 200);
    }
  }

  if (report) {
    return (
      <div className="ml-exam-room">
        <header className="ml-exam-chrome">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2.5">
            <Link
              href="/app"
              className="btn-live text-sm text-white/55 hover:text-white"
            >
              ← Today
            </Link>
            <span className="truncate text-sm font-medium text-white/80">
              {contestName}
              <span className="ml-2 text-white/40">· results</span>
            </span>
            {retrySettings ? (
              <button
                type="button"
                disabled={retrying}
                className="btn-live shrink-0 rounded-md bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-white disabled:opacity-50"
                onClick={async () => {
                  if (retrying) return;
                  setRetrying(true);
                  try {
                    const res = await fetch("/api/sessions/start", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        contest: retrySettings.contest,
                        mode: "CONTEST",
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok)
                      throw new Error(data.error || "Could not restart");
                    router.push(data.redirect);
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : "Could not start again"
                    );
                    setRetrying(false);
                  }
                }}
              >
                {retrying ? "Starting…" : "New mock"}
              </button>
            ) : (
              <span className="w-16" />
            )}
          </div>
        </header>

        <div className="mx-auto max-w-4xl space-y-5 px-3 py-6 sm:px-4">
          <SessionResultsHero
            modeLabel="Mock test"
            contestName={contestName}
            timedOut={timedOut}
            report={report}
            previousBest={previousBestScore}
            contestTheme={contestTheme}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/app"
              className="btn-live rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/15"
            >
              Back to Today
            </Link>
            <DrillMissedButton
              contest={contest}
              problemIds={problems
                .filter((p) => feedback[p.id] && !feedback[p.id].correct)
                .map((p) => p.id)}
            />
          </div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-white/45">
            Marked booklet
          </h3>
          {error ? (
            <p className="text-sm text-rose-300" role="alert">
              {error}
            </p>
          ) : null}
          <MockBooklet
            contest={contest}
            problems={problems}
            answers={answers}
            voided={voided}
            sections={meta?.sections}
            review
            feedback={feedback}
            onAnswer={() => {}}
            onVoid={() => {}}
            onFocusIndex={setActiveIndex}
          />
        </div>
      </div>
    );
  }

  if (showPreflight) {
    return (
      <div className="ml-exam-room">
        <MockPreflight
          contestName={contestName}
          contest={contest}
          meta={meta}
          problemCount={problems.length}
          timeLimitSec={timeLimitSec}
          scoringLine={scoringLine}
          starting={starting}
          error={error}
          onBegin={() => void beginMock()}
        />
      </div>
    );
  }

  return (
    <div className="ml-exam-room">
      <NsExamLock active={contest === "NUMBER_SENSE"} />
      {/* Slim exam chrome — replaces full app nav */}
      <header className="ml-exam-chrome">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
          <Link
            href="/app/practice-tests"
            className="btn-live shrink-0 text-xs text-white/45 hover:text-white/85"
            title="Exit mock (progress is saved)"
          >
            Exit
          </Link>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {contestName}
            </p>
            <p className="text-[11px] tabular-nums text-white/40">
              {answeredCount}/{problems.length} answered
              {contest === "NUMBER_SENSE" ? " · no erase locked" : ""}
            </p>
          </div>

          {remaining != null && (
            <span
              className={`shrink-0 rounded-md px-2.5 py-1 font-mono text-sm font-bold tabular-nums ${
                remaining < 60
                  ? "bg-rose-500/25 text-rose-100"
                  : "bg-white/10 text-amber-100"
              }`}
              aria-live="polite"
            >
              {formatDuration(remaining)}
            </span>
          )}

          <button
            type="button"
            onClick={() => setMapOpen((v) => !v)}
            aria-expanded={mapOpen}
            className="btn-live shrink-0 rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/70 hover:bg-white/10 hover:text-white"
          >
            {mapOpen ? "Hide map" : "Map"}
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void finalize(false)}
            className="btn-live shrink-0 rounded-md bg-white px-3 py-1.5 text-xs font-bold text-slate-900 shadow hover:bg-slate-100 disabled:opacity-50"
          >
            {submitting ? "…" : "Submit"}
          </button>
        </div>

        {mapOpen ? (
          <div className="border-t border-white/8 px-3 py-2 sm:px-4">
            <div className="mx-auto max-w-4xl">
              <MockJumpMap
                count={problems.length}
                answers={answers}
                voided={voided}
                problemIds={problems.map((p) => p.id)}
                activeIndex={activeIndex}
                onJump={(i) => {
                  jumpTo(i);
                  setMapOpen(false);
                }}
                variant="dark"
              />
            </div>
          </div>
        ) : null}
      </header>

      <div className="mx-auto max-w-4xl space-y-3 px-3 py-5 sm:px-4 sm:py-7">
        {contest === "NUMBER_SENSE" ? (
          <div className="rounded-md border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100/95">
            <p className="font-semibold uppercase tracking-wide text-amber-50">
              Number Sense rules locked
            </p>
            <p className="mt-0.5">
              Backspace is blocked. Copy, paste, and selecting the paper are
              off. Use Void to strike an answer (counts wrong).
            </p>
          </div>
        ) : null}

        {submitting ? (
          <p className="rounded-md border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-sm font-medium text-amber-100">
            {timedOut
              ? "Time’s up — submitting your mock and loading results…"
              : "Submitting…"}
          </p>
        ) : null}

        {error ? (
          <p className="text-sm text-rose-300" role="alert">
            {error}
          </p>
        ) : null}

        <MockBooklet
          contest={contest}
          problems={problems}
          answers={answers}
          voided={voided}
          sections={meta?.sections}
          disabled={submitting}
          onAnswer={onAnswer}
          onVoid={onVoid}
          onFocusIndex={setActiveIndex}
        />
      </div>
    </div>
  );
}
