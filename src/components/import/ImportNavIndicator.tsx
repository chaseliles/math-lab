"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useImportJobOptional } from "./ImportJobProvider";

/**
 * Compact progress chip under the app nav while a PDF import runs
 * (or when finished with figure assignment still needed).
 * Survives navigating away from /instructor/import.
 */
export function ImportNavIndicator() {
  const job = useImportJobOptional();
  const pathname = usePathname();
  if (!job) return null;

  const { phase, percent, activeDetail, fileName, needsImageAssign, cancelImport } =
    job;

  const showRunning = phase === "running";
  const showDone =
    (phase === "complete" && needsImageAssign) ||
    phase === "error" ||
    phase === "cancelled";
  if (!showRunning && !showDone) return null;

  // On the import page the full panel is enough; keep a thin strip only when off-page
  // or when figure assignment still needs attention.
  const onImportPage = pathname.startsWith("/instructor/import");
  if (onImportPage && phase === "running") {
    // Still show a slim bar so cancel / % is always visible while scrolling
  }

  const label =
    phase === "running"
      ? activeDetail || "Importing packet…"
      : phase === "complete" && needsImageAssign
        ? "Import done — assign figure question numbers"
        : phase === "error"
          ? job.error || "Import failed"
          : "Import cancelled";

  const tone =
    phase === "running"
      ? "border-indigo-400/40 bg-indigo-950/90"
      : phase === "complete"
        ? "border-amber-400/40 bg-amber-950/90"
        : "border-rose-400/40 bg-rose-950/90";

  return (
    <div
      className={`sticky top-0 z-40 border-b ${tone} text-white shadow-md backdrop-blur-md`}
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4">
        {phase === "running" && (
          <span
            className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-teal-300"
            aria-hidden
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xs font-bold uppercase tracking-wide text-white/90">
              {phase === "running"
                ? "Import"
                : phase === "complete"
                  ? "Figures"
                  : "Import"}
            </span>
            {fileName && (
              <span className="truncate text-xs text-white/70">{fileName}</span>
            )}
          </div>
          <p className="truncate text-sm text-white/95">{label}</p>
          {phase === "running" && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#5b96ff] transition-[width] duration-500"
                style={{ width: `${Math.min(100, Math.max(4, percent))}%` }}
              />
            </div>
          )}
        </div>
        <span className="shrink-0 tabular-nums text-sm font-semibold text-white/90">
          {phase === "running" ? `${Math.round(percent)}%` : null}
        </span>
        {!onImportPage && (
          <Link
            href="/instructor/import"
            className="btn-live shrink-0 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            {phase === "running"
              ? "Open import"
              : needsImageAssign
                ? "Assign figures"
                : "Open import"}
          </Link>
        )}
        {phase === "running" && (
          <button
            type="button"
            onClick={cancelImport}
            className="btn-live shrink-0 rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-rose-200"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
