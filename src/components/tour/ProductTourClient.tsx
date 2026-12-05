"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  TOUR_UPDATED,
  getTourTrack,
  tourGroups,
  type TourAudience,
  type TourStep,
} from "@/lib/product-tour";
import { highlightTourNav } from "@/lib/tour-nav-highlight";

type Props = {
  /** Default track */
  initialAudience: TourAudience;
  /** Allow switching student ↔ instructor (staff only) */
  allowSwitch?: boolean;
};

export function ProductTourClient({
  initialAudience,
  allowSwitch = false,
}: Props) {
  const [audience, setAudience] = useState<TourAudience>(initialAudience);
  const [stepIndex, setStepIndex] = useState(0);
  const [filterGroup, setFilterGroup] = useState<string | "all">("all");

  const track = useMemo(() => getTourTrack(audience), [audience]);
  const groups = useMemo(() => tourGroups(track), [track]);

  const visibleSteps = useMemo(() => {
    if (filterGroup === "all") return track.steps;
    return track.steps.filter((s) => s.group === filterGroup);
  }, [track, filterGroup]);

  // Keep step index in range when filter/audience changes
  const safeIndex = Math.min(stepIndex, Math.max(0, visibleSteps.length - 1));
  const step = visibleSteps[safeIndex] as TourStep | undefined;

  function selectStep(i: number) {
    setStepIndex(i);
  }

  // Flash matching nav whenever the active tour step changes
  useEffect(() => {
    if (!step?.navHighlight) return;
    const t = window.setTimeout(() => {
      highlightTourNav(step.navHighlight!);
    }, 50);
    return () => window.clearTimeout(t);
  }, [step?.id, step?.navHighlight, audience, filterGroup]);

  function selectAudience(a: TourAudience) {
    setAudience(a);
    setStepIndex(0);
    setFilterGroup("all");
  }

  return (
    <div className="space-y-6">
      {allowSwitch ? (
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["student", "Student tour"],
              ["instructor", "Instructor tour"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => selectAudience(id)}
              className={`lab-pill ${
                audience === id ? "lab-pill-solid" : "lab-pill-ghost"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      <p className="text-sm text-[var(--lab-dim,#c8c9ce)]">{track.subtitle}</p>
      <p className="text-sm font-medium">
        Tip: click a card and watch the top menu flash — dropdowns open
        automatically when needed.
      </p>
      <p className="text-xs text-[var(--lab-faint,#9a9ba3)]">
        Demo map updated {TOUR_UPDATED}. Edit{" "}
        <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
          src/lib/product-tour.ts
        </code>{" "}
        when features change.
      </p>

      {/* Destination map */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium">Where to go</h2>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFilterGroup("all");
                setStepIndex(0);
              }}
              className={`lab-pill lab-pill-sm ${
                filterGroup === "all" ? "lab-pill-solid" : "lab-pill-ghost"
              }`}
            >
              All
            </button>
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setFilterGroup(g);
                  setStepIndex(0);
                }}
                className={`lab-pill lab-pill-sm ${
                  filterGroup === g ? "lab-pill-solid" : "lab-pill-ghost"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSteps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => selectStep(i)}
              className={`rounded-2xl border p-4 text-left ${
                safeIndex === i
                  ? "border-white/30 bg-white/10"
                  : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full border border-white/10 bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--lab-dim,#c8c9ce)]">
                  {s.group}
                </span>
                <span className="font-mono text-xs text-[var(--lab-faint,#9a9ba3)]">
                  {i + 1}/{visibleSteps.length}
                </span>
              </div>
              <h3 className="mt-2 font-medium">{s.title}</h3>
              <p className="mt-1 text-xs font-medium text-[var(--lab-dim,#c8c9ce)]">
                {s.where}
              </p>
              <p className="mt-1.5 line-clamp-2 text-sm text-[var(--lab-dim,#c8c9ce)]">
                {s.body}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Guided step detail */}
      {step ? (
        <section className="studio-well">
          <div className="relative">
            <div className="relative z-10 space-y-4 px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
                  <span className="h-1 w-1 rounded-full bg-current opacity-80" />
                  Step {safeIndex + 1} of {visibleSteps.length} · {step.group}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={safeIndex <= 0}
                    onClick={() => selectStep(Math.max(0, safeIndex - 1))}
                    className="lab-pill lab-pill-sm lab-pill-ghost disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safeIndex >= visibleSteps.length - 1}
                    onClick={() =>
                      selectStep(
                        Math.min(visibleSteps.length - 1, safeIndex + 1)
                      )
                    }
                    className="lab-pill lab-pill-sm lab-pill-ghost disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-white">{step.title}</h2>
                <p className="mt-1 text-sm font-medium text-teal-200/90">
                  {step.where}
                </p>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">
                  {step.body}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={step.href}
                  className="lab-pill lab-pill-solid"
                >
                  Open this page →
                </Link>
                {step.hrefAlt ? (
                  <Link
                    href={step.hrefAlt.href}
                    className="lab-pill lab-pill-ghost"
                  >
                    {step.hrefAlt.label}
                  </Link>
                ) : null}
              </div>

              {/* Progress dots */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {visibleSteps.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to step ${i + 1}: ${s.title}`}
                    onClick={() => selectStep(i)}
                    className={`h-1.5 rounded-full transition ${
                      i === safeIndex
                        ? "w-6 bg-white"
                        : i < safeIndex
                          ? "w-3 bg-white/40"
                          : "w-3 bg-white/15"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
