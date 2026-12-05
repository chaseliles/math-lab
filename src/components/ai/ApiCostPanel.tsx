import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Shared chrome for anything that spends xAI / Grok API tokens.
 * Matches the AI Tutor dark hero theme so paid features are visually obvious.
 */
export function ApiCostPanel({
  eyebrow = "Uses API tokens",
  title,
  description,
  badge,
  children,
  className = "",
  headerRight,
}: {
  /** Small uppercase label — default “Uses API tokens” */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Optional pill next to title (e.g. “Open”) */
  badge?: ReactNode;
  headerRight?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`api-cost-panel hero-grid relative overflow-hidden rounded-2xl border border-white/10 shadow-xl shadow-indigo-950/40 ${className}`}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-teal-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-8 -left-8 h-36 w-36 rounded-full bg-indigo-500/20 blur-3xl" />

      <div className="relative z-10 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
              {eyebrow}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white sm:text-lg">
                {title}
              </h2>
              {badge}
            </div>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {description}
              </p>
            )}
          </div>
          {headerRight}
        </div>
      </div>

      {children != null && (
        <div className="relative z-10 border-t border-white/10 px-4 pb-4 pt-3 sm:px-5">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Compact API chrome for the right half of a toolbar row.
 * Title + “Uses API” on one line (eyebrow to the right) for a streamlined strip.
 */
export function ApiCostInline({
  eyebrow = "Uses API",
  title,
  description,
  action,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`api-cost-panel api-cost-inline hero-grid relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-white/10 px-3 py-2 shadow-md shadow-indigo-950/20 ${className}`}
    >
      <div className="pointer-events-none absolute -right-5 -top-8 h-20 w-20 rounded-full bg-teal-400/12 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-6 -left-4 h-16 w-16 rounded-full bg-indigo-500/18 blur-2xl" />
      <div className="relative z-10 min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <p className="truncate text-[13px] font-semibold leading-tight text-white">
            {title}
          </p>
          {eyebrow ? (
            <span className="shrink-0 rounded-full border border-teal-400/25 bg-teal-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-teal-300">
              {eyebrow}
            </span>
          ) : null}
        </div>
        {description && (
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
            {description}
          </p>
        )}
      </div>
      <div className="relative z-10 shrink-0">{action}</div>
    </div>
  );
}

/** Primary CTA inside API cost panels — gradient + hover glow (site-wide via .api-cost-btn) */
export function ApiCostButton({
  children,
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`btn-live api-cost-btn ${className}`}
      {...props}
    >
      <span className="api-cost-btn-shine" aria-hidden />
      <span className="relative z-10">{children}</span>
    </button>
  );
}
