"use client";

import { useEffect, useState } from "react";
import { ApiCostPanel } from "@/components/ai/ApiCostPanel";
import type { ImportStep, StepStatus } from "@/lib/import-progress";

export type { ImportStep, StepStatus } from "@/lib/import-progress";

const DETAILS_PREF_KEY = "ml-import-progress-details";

function readDetailsPref(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const v = localStorage.getItem(DETAILS_PREF_KEY);
    if (v === "0") return false;
    if (v === "1") return true;
  } catch {
    /* ignore */
  }
  return true;
}

/** CSS ring spinner — clearer than a glyph that may not animate. */
function SpinRing({
  className = "h-5 w-5",
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 ${
        light
          ? "border-white/35 border-t-white"
          : "border-white/25 border-t-white"
      } ${className}`}
      role="status"
      aria-label="In progress"
    />
  );
}

export function ImportProgress({
  fileName,
  steps,
  statuses,
  activeDetail,
  percent,
  onCancel,
}: {
  fileName?: string | null;
  steps: ImportStep[];
  statuses: Record<string, StepStatus>;
  activeDetail?: string | null;
  percent: number;
  onCancel?: () => void;
}) {
  const [showDetails, setShowDetails] = useState(true);
  const [prefReady, setPrefReady] = useState(false);

  useEffect(() => {
    setShowDetails(readDetailsPref());
    setPrefReady(true);
  }, []);

  function toggleDetails() {
    setShowDetails((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DETAILS_PREF_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const activeStep = steps.find((s) => statuses[s.id] === "active");
  const hasError = steps.some((s) => statuses[s.id] === "error");
  const allDone =
    steps.length > 0 &&
    steps.every(
      (s) => statuses[s.id] === "done" || statuses[s.id] === "skipped"
    );
  const inProgress = !allDone && !hasError && percent < 100;

  return (
    <ApiCostPanel
      className="ml-step-in"
      title="Importing packet"
      description={
        fileName
          ? fileName
          : "Import in progress — multipass PDF read uses API tokens."
      }
      headerRight={
        <button
          type="button"
          onClick={toggleDetails}
          className="btn-live rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
          aria-expanded={showDetails}
        >
          {showDetails ? "Hide details" : "Show details"}
        </button>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
            <span className="flex min-w-0 items-center gap-2">
              {inProgress && <SpinRing className="h-3.5 w-3.5 shrink-0" />}
              <span className="ml-pulse-soft truncate text-teal-300">
                {activeDetail ||
                  (activeStep ? activeStep.label : null) ||
                  (allDone ? "Finished" : "Processing…")}
              </span>
            </span>
            <span className="shrink-0 tabular-nums text-slate-300">
              {Math.round(percent)}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="ml-shimmer-bar h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${Math.min(100, Math.max(4, percent))}%` }}
            />
          </div>
          {!showDetails && activeStep && (
            <p className="mt-2 text-xs text-slate-500">
              <span className="font-medium text-slate-400">
                {activeStep.label}
              </span>
              {activeDetail && activeDetail !== activeStep.label
                ? ` — ${activeDetail}`
                : null}
            </p>
          )}
        </div>

        {showDetails && prefReady && (
          <ol className="space-y-0">
            {steps.map((step, i) => {
              const st = statuses[step.id] || "pending";
              return (
                <li
                  key={step.id}
                  className={`ml-step-in flex gap-3 rounded-xl px-2 py-3 ${
                    st === "active" ? "bg-white/5" : ""
                  }`}
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <StepIcon status={st} />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold ${
                        st === "active"
                          ? "text-teal-200"
                          : st === "done"
                            ? "text-slate-100"
                            : st === "error"
                              ? "text-rose-300"
                              : "text-slate-500"
                      }`}
                    >
                      {step.label}
                    </p>
                    <p
                      className={`mt-0.5 text-xs leading-relaxed ${
                        st === "active"
                          ? "text-slate-400"
                          : st === "error"
                            ? "text-rose-400"
                            : "text-slate-500"
                      }`}
                    >
                      {st === "active" && activeDetail
                        ? activeDetail
                        : step.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <p className="border-t border-white/10 pt-3 text-xs text-slate-500">
          Big packets often take 5–15 minutes (several read passes). Progress
          streams live — we only abort if the server goes silent for 8 minutes.
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="btn-live ml-2 font-semibold text-slate-300 underline-offset-2 hover:text-rose-300 hover:underline"
            >
              Cancel
            </button>
          )}
        </p>
      </div>
    </ApiCostPanel>
  );
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === "done") {
    return (
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300">
        ✓
      </span>
    );
  }
  if (status === "active") {
    return (
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10">
        <SpinRing className="h-3.5 w-3.5" light />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-sm font-bold text-rose-300">
        !
      </span>
    );
  }
  if (status === "skipped") {
    return (
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-xs text-slate-500">
        –
      </span>
    );
  }
  return (
    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white/15 bg-white/5 text-xs text-slate-600">
      {""}
    </span>
  );
}
