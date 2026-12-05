"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { PracticeRecommendation } from "@/lib/student-performance";
import { recommendationToTrainQuery } from "@/lib/train-query";
import { contestPath, CONTESTS } from "@/lib/contests";

const MODE_HOOK: Record<string, string> = {
  LEARN: "Learn the move",
  DRILL: "Lock it in",
  SPEED: "Race the clock",
  CONTEST: "Take the mock",
};

const MODE_CTA: Record<string, string> = {
  LEARN: "Let's go",
  DRILL: "Let's go",
  SPEED: "Race it",
  CONTEST: "Start the mock",
};

export function FocusPracticeCard({
  focus,
  coldStart,
  readOnly = false,
}: {
  focus: PracticeRecommendation;
  coldStart?: boolean;
  /** Instructor view — no start-session actions */
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = CONTESTS[focus.contest];
  const trainHref = `/app/train/${contestPath(focus.contest)}?${recommendationToTrainQuery(focus)}`;
  const topicTitle = focus.topics.length
    ? focus.topics.join(" + ")
    : meta?.name || "Your events";
  const hook = coldStart
    ? "First run"
    : MODE_HOOK[focus.mode] || "Up next";
  const cta = loading
    ? "Starting…"
    : MODE_CTA[focus.mode] || "Let's go";
  const timeLabel =
    focus.timeLimitSec != null && focus.timeLimitSec > 0
      ? `${Math.round(focus.timeLimitSec / 60)} min`
      : "untimed";

  async function startNow() {
    if (readOnly || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contest: focus.contest,
          mode: focus.mode,
          problemCount: focus.problemCount,
          topics: focus.topics,
          timeLimitSec: focus.timeLimitSec,
          difficultyMin: focus.difficultyMin,
          difficultyMax: focus.difficultyMax,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start");
      router.push(data.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
      setLoading(false);
    }
  }

  return (
    <article className="studio-well text-[var(--lab-ink,#f3f5fb)]">
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--lab-faint,#9a9ba3)]">
            {hook}
            {coldStart ? " · warm-up" : ""}
          </p>
          <span className="rounded-full border border-white/10 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lab-dim,#c8c9ce)]">
            {meta?.shortName || focus.contest} · {focus.problemCount} Q ·{" "}
            {timeLabel}
          </span>
        </div>

        <h2 className="mt-2 text-2xl font-medium tracking-tight sm:text-3xl">
          {topicTitle}
        </h2>
        <p className="mt-2 max-w-xl text-sm font-light leading-relaxed text-[var(--lab-dim,#c8c9ce)]">
          {coldStart
            ? "Quick warm-up so we can see what you already crush."
            : focus.rationale}
        </p>

        {!readOnly ? (
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={loading}
              onClick={() => void startNow()}
              className="lab-pill lab-pill-solid min-h-12 flex-1 justify-center disabled:opacity-50"
            >
              {cta}
            </button>
            <Link
              href={trainHref}
              className="lab-pill lab-pill-ghost justify-center"
            >
              Change this
            </Link>
          </div>
        ) : (
          <p className="mt-4 text-xs font-medium text-[var(--lab-faint,#9a9ba3)]">
            They start this from Home → Today.
          </p>
        )}
        {error ? (
          <p className="mt-2 text-sm text-rose-300" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  );
}
