import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  LMS_CAPABILITIES,
  LMS_STATUS_LABEL,
  type LmsCapability,
  type LmsStatus,
} from "@/lib/lms-roadmap";

const STATUS_STYLES: Record<
  LmsStatus,
  { chip: string; ring: string }
> = {
  live: {
    chip: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30",
    ring: "hover:border-emerald-300/80",
  },
  partial: {
    chip: "bg-amber-500/15 text-amber-100 ring-1 ring-amber-400/30",
    ring: "hover:border-amber-300/80",
  },
  planned: {
    chip: "bg-slate-500/20 text-slate-200 ring-1 ring-slate-400/25",
    ring: "hover:border-white/20",
  },
};

export function LmsStatusChip({
  status,
  className,
}: {
  status: LmsStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
        STATUS_STYLES[status].chip,
        className
      )}
    >
      {LMS_STATUS_LABEL[status]}
    </span>
  );
}

export function LmsCapabilityCard({
  cap,
  dense,
}: {
  cap: LmsCapability;
  dense?: boolean;
}) {
  const styles = STATUS_STYLES[cap.status];
  return (
    <Link
      href={cap.href}
      className={cn(
        "card-live btn-live group relative block overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5",
        styles.ring
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-bold text-[color:var(--lab-ink)]">
          {cap.title}
        </h3>
        <LmsStatusChip status={cap.status} />
      </div>
      <p className="mt-1.5 text-sm text-[color:var(--lab-dim)]">{cap.summary}</p>
      {!dense ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#6ee7b7]">
              Have
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-[color:var(--lab-dim)]">
              {cap.have.slice(0, 3).map((h) => (
                <li key={h} className="flex gap-1.5">
                  <span className="mt-0.5 text-emerald-500">✓</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#fcd34d]">
              Still need
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-[color:var(--lab-dim)]">
              {cap.missing.slice(0, 3).map((m) => (
                <li key={m} className="flex gap-1.5">
                  <span className="mt-0.5 text-amber-500">○</span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-[11px] text-[color:var(--lab-faint)]">
        Foundation: {cap.foundation}
      </p>
    </Link>
  );
}

export function LmsCapabilityGrid({
  only,
  dense,
}: {
  only?: string[];
  dense?: boolean;
}) {
  const list = only
    ? LMS_CAPABILITIES.filter((c) => only.includes(c.id))
    : LMS_CAPABILITIES;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map((cap) => (
        <LmsCapabilityCard key={cap.id} cap={cap} dense={dense} />
      ))}
    </div>
  );
}

export function LmsBuilderShell({
  title,
  blurb,
  steps,
  emptyTitle,
  emptyBody,
  related,
}: {
  title: string;
  blurb: string;
  steps: Array<{ n: string; label: string; detail: string }>;
  emptyTitle: string;
  emptyBody: string;
  related: Array<{ href: string; label: string; body: string }>;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-dashed border-[rgba(77,138,255,0.35)] bg-[rgba(77,138,255,0.08)] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <LmsStatusChip status="planned" />
          <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--lab-faint)]">
            Builder not wired yet
          </span>
        </div>
        <h2 className="mt-2 text-lg font-bold text-[color:var(--lab-ink)]">{title}</h2>
        <p className="mt-1 max-w-3xl text-sm text-[color:var(--lab-dim)]">{blurb}</p>
        <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <li
              key={s.n}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
            >
              <p className="text-xs font-bold text-[#c5d4ff]">Step {s.n}</p>
              <p className="mt-0.5 text-sm font-semibold text-[color:var(--lab-ink)]">
                {s.label}
              </p>
              <p className="mt-1 text-xs text-[color:var(--lab-dim)]">{s.detail}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-xl">
          ▢
        </div>
        <h3 className="mt-3 font-bold text-[color:var(--lab-ink)]">{emptyTitle}</h3>
        <p className="mx-auto mt-1 max-w-lg text-sm text-[color:var(--lab-dim)]">
          {emptyBody}
        </p>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--lab-faint)]">
          Build on what exists
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {related.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className="card-live rounded-xl border border-white/10 bg-white/[0.04] p-4 hover:border-[rgba(77,138,255,0.45)]"
            >
              <p className="font-semibold text-[color:var(--lab-ink)]">{r.label}</p>
              <p className="mt-1 text-xs text-[color:var(--lab-dim)]">{r.body}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LmsSubnav({ active }: { active: "hub" | "lessons" | "assignments" | "assessments" }) {
  const items = [
    { id: "hub" as const, href: "/instructor/lms", label: "Overview" },
    { id: "lessons" as const, href: "/instructor/lms/lessons", label: "Lessons" },
    {
      id: "assignments" as const,
      href: "/instructor/lms/assignments",
      label: "Assignments",
    },
    {
      id: "assessments" as const,
      href: "/instructor/lms/assessments",
      label: "Tests & quizzes",
    },
  ];
  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1.5">
      {items.map((item) => {
        const on = item.id === active;
        return (
          <Link
            key={item.id}
            href={item.href}
            className={cn(
              "lab-pill lab-pill-sm",
              on ? "lab-pill-solid" : "lab-pill-ghost"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
