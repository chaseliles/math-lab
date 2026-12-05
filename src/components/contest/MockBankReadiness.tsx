"use client";

import { useState } from "react";

export type CalcSectionReadiness = {
  id: string;
  label: string;
  available: number;
  target: number;
};

type Props = {
  available: number;
  target: number;
  ready: boolean;
  calcSections?: CalcSectionReadiness[];
};

export function MockBankReadiness({
  available,
  target,
  ready,
  calcSections,
}: Props) {
  const hasDetails = !ready || (calcSections?.length ?? 0) > 0;
  const [open, setOpen] = useState(false);

  const summary = ready
    ? `Bank: ${available} published · full mock ready`
    : `Bank: ${available} published · partial mock (${available}/${target})`;

  if (!hasDetails) {
    return (
      <p
        className={`mt-3 text-xs font-medium ${
          ready ? "text-emerald-200" : "text-amber-100"
        }`}
      >
        {summary}
      </p>
    );
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`btn-live flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition ${
          ready
            ? "border-emerald-300/25 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/15"
            : "border-amber-300/25 bg-amber-400/10 text-amber-100 hover:bg-amber-400/15"
        }`}
      >
        <span className="min-w-0 truncate">{summary}</span>
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide opacity-70">
          {open ? "Hide" : "Details"}
        </span>
      </button>

      {open ? (
        <div className="mt-1.5 space-y-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] text-[var(--lab-dim,#c8c9ce)]">
          {!ready ? (
            <p>
              Full mock needs {target} eligible published problems
              {available < target
                ? ` (${target - available} more). Math mocks only use multiple-choice (A–E); drafts and other answer types do not count until fixed/published.`
                : " (section mix short for Calculator)."}.
            </p>
          ) : null}
          {calcSections?.length ? (
            <ul className="space-y-0.5">
              {calcSections.map((s) => {
                const ok = s.available >= s.target;
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>{s.label}</span>
                    <span
                      className={`tabular-nums font-semibold ${
                        ok ? "text-emerald-200" : "text-amber-100"
                      }`}
                    >
                      {s.available}/{s.target}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
