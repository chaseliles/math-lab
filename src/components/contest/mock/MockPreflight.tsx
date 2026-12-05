"use client";

import Link from "next/link";
import type { MockAssemblyMeta } from "@/lib/mock-assembly";
import { formatDuration } from "@/lib/utils";

type Props = {
  contestName: string;
  contest: string;
  meta: MockAssemblyMeta | null;
  problemCount: number;
  timeLimitSec: number;
  scoringLine: string;
  starting: boolean;
  error: string | null;
  onBegin: () => void;
};

function rulesFor(contest: string): string[] {
  if (contest === "NUMBER_SENSE") {
    return [
      "10 minutes · 80 mental-math problems (or as many as the bank allows).",
      "No calculator and no scratch work — copy, paste, and selecting the test are locked on this screen.",
      "No erasures: backspace is blocked. Use Void to strike an answer (counts wrong).",
      "Scoring: +5 correct; −4 wrong; −4 for blanks through your last attempt.",
    ];
  }
  if (contest === "CALCULATOR") {
    return [
      "30 minutes · 70 problems: Numerical (raw calc), Stated (word), Geometry.",
      "Format cycles: calculations → word problems → geometry, then repeats (harder each round).",
      "Handheld calculator permitted (bring your own — no on-screen calc).",
      "Scoring: +5 correct; −2 wrong; blanks free.",
    ];
  }
  return [
    "40 minutes · 60 multiple-choice questions (A–E only).",
    "Every item is multiple choice — choices listed under each stem.",
    "Problems generally get harder as the test progresses.",
    "Scoring: +6 correct; −2 wrong; blanks free.",
  ];
}

export function MockPreflight({
  contestName,
  contest,
  meta,
  problemCount,
  timeLimitSec,
  scoringLine,
  starting,
  error,
  onBegin,
}: Props) {
  const rules = rulesFor(contest);
  const minutes = Math.round(timeLimitSec / 60);

  // Extra bottom height past glow spin/breathe so scrollbar track doesn’t jump
  return (
    <div className="relative flex min-h-[calc(100vh+10rem)] w-full flex-col justify-start pb-24 pt-4 sm:pt-5">
      <div className="relative z-10 mx-auto w-full max-w-xl space-y-5 px-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <Link
            href="/app/practice-tests"
            className="btn-live text-white/45 transition hover:text-white/90"
          >
            ← Exit
          </Link>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30">
            Testing room
          </span>
        </div>

        <div className="ml-exam-splash-glow">
          <div className="overflow-hidden rounded-2xl border border-slate-800/50 bg-slate-950/40 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.06] backdrop-blur-[2px]">
            <div className="hero-grid relative">
              <div
                className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl"
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -bottom-16 left-1/4 h-36 w-36 rounded-full bg-violet-500/8 blur-3xl"
                aria-hidden
              />

              <div className="relative z-10 space-y-6 px-6 py-7 sm:px-8 sm:py-8">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
                    <span className="h-1 w-1 rounded-full bg-current opacity-80" />
                    Mock test · preflight
                  </p>
                  <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {contestName}
                  </h1>
                  <p className="mt-2 text-sm text-white/55">
                    {problemCount} problems · {minutes} min · {scoringLine}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white/[0.06] px-3 py-2.5 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">
                      Items
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
                      {problemCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] px-3 py-2.5 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">
                      Time
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-100">
                      {formatDuration(timeLimitSec)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] px-3 py-2.5 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">
                      Mode
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-white">
                      {meta?.partial ? "Partial" : "Full"}
                    </p>
                  </div>
                </div>

                {meta?.partial ? (
                  <div className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-100/95">
                    <p className="font-semibold text-amber-50">
                      Partial mock ({meta.actualCount} of {meta.targetCount}{" "}
                      items)
                    </p>
                    <p className="mt-1 text-amber-100/90">
                      {meta.bankHint ||
                        `The form is built dynamically from published bank problems. Only ${meta.actualCount} eligible item(s) are available.`}
                    </p>
                    <p className="mt-1.5 text-xs text-amber-100/70">
                      Timing still uses the full contest clock. Publish more
                      problems (or convert Math items to multiple choice) in
                      Content Studio for a full test.
                    </p>
                  </div>
                ) : null}

                {contest === "CALCULATOR" ? (
                  <ul className="flex flex-wrap gap-2">
                    <li className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/70">
                      Numerical: 35
                    </li>
                    <li className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/70">
                      Stated: 21
                    </li>
                    <li className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/70">
                      Geometry: 14
                    </li>
                    <li className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/55">
                      7 cycles · harder each round
                    </li>
                  </ul>
                ) : meta?.sections?.length ? (
                  <ul className="flex flex-wrap gap-2">
                    {meta.sections.map((s) => (
                      <li
                        key={`${s.id}-${s.label}-${s.count}`}
                        className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/70"
                      >
                        {s.label}: {s.count}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                    Contest rules
                  </p>
                  <ul className="mt-2.5 grid list-disc gap-x-5 gap-y-1.5 pl-4 text-sm leading-relaxed text-white/75 sm:grid-cols-2">
                    {rules.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>

                <p className="text-xs leading-relaxed text-white/40">
                  The clock starts when you begin. App navigation stays hidden
                  until you finish. The paper form appears after you start.
                </p>

                {error ? (
                  <p className="text-sm text-rose-300" role="alert">
                    {error}
                  </p>
                ) : null}

                <button
                  type="button"
                  disabled={starting}
                  onClick={onBegin}
                  className="btn-live ml-exam-begin-btn w-full"
                >
                  <span>{starting ? "Starting…" : "Begin Test"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
