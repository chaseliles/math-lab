import { cn } from "@/lib/utils";
import Link from "next/link";

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "card-live rounded-2xl border p-4 sm:p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Class dashboard panel: one surface, shadow edge, no nested well. */
export function DashCard({
  children,
  className,
  tight = false,
}: {
  children: React.ReactNode;
  className?: string;
  tight?: boolean;
}) {
  return (
    <div
      className={cn("dash-card", tight && "dash-card--tight", className)}
    >
      {children}
    </div>
  );
}

export function Kpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
        {label}
      </p>
      <p className="mt-1 text-2xl font-medium text-[var(--lab-ink,#f3f5fb)]">{value}</p>
      {hint && <p className="mt-1 text-xs font-light text-[var(--lab-dim,#c8c9ce)]">{hint}</p>}
    </Card>
  );
}

/** Studio-style navigation card (instructor / student hubs) */
export function LinkCard({
  href,
  title,
  body,
  className,
}: {
  href: string;
  title: string;
  body: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "card-live btn-live group relative block overflow-hidden rounded-2xl border p-4 sm:p-5",
        className
      )}
    >
      <h3 className="font-medium text-[var(--lab-ink,#f3f5fb)]">{title}</h3>
      <p className="mt-1 text-sm font-light leading-relaxed text-[var(--lab-dim,#c8c9ce)]">
        {body}
      </p>
      <p className="mt-3 text-xs font-medium text-[var(--lab-faint,#9a9ba3)]">
        Open →
      </p>
    </Link>
  );
}

export function ContestCard({
  href,
  title,
  description,
  meta,
  gradient: _gradient,
  chipClass,
}: {
  href: string;
  title: string;
  description: string;
  meta: string;
  gradient: string;
  /** Optional themed chip for meta line */
  chipClass?: string;
}) {
  return (
    <Link
      href={href}
      className="card-live btn-live group relative flex h-full flex-col overflow-hidden rounded-2xl border p-5 sm:p-6"
    >
      <h3 className="text-lg font-medium text-[var(--lab-ink,#f3f5fb)]">{title}</h3>
      <p className="mt-2 flex-1 text-sm font-light leading-relaxed text-[var(--lab-dim,#c8c9ce)]">
        {description}
      </p>
      <p
        className={cn(
          "mt-4 inline-flex w-fit rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
          chipClass ||
            "border-[color:var(--lab-line,rgba(255,255,255,0.08))] bg-[rgba(255,255,255,0.06)] text-[var(--lab-dim,#c8c9ce)]"
        )}
      >
        {meta}
      </p>
    </Link>
  );
}
