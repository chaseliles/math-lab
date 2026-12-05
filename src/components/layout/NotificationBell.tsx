"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { StaffNotifications } from "@/lib/notifications";
import { NavBadge } from "./NavBadge";

export function NotificationBell({
  initial,
}: {
  initial: StaffNotifications;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(initial);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setData(initial);
  }, [initial]);

  // Soft refresh when tab becomes visible
  useEffect(() => {
    async function refresh() {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as StaffNotifications;
        setData(json);
      } catch {
        /* ignore */
      }
    }
    function onVis() {
      if (document.visibilityState === "visible") void refresh();
    }
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const total = data?.total ?? 0;
  const pendingApprovals = data?.pendingApprovals ?? data?.pendingShortcuts ?? 0;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={
          total
            ? `${total} notification${total === 1 ? "" : "s"}`
            : "Notifications"
        }
        onClick={() => setOpen((v) => !v)}
        className="btn-live app-nav-item relative overflow-visible"
      >
        <span className="text-base leading-none" aria-hidden>
          🔔
        </span>
        <span className="app-nav-label hidden font-semibold sm:inline">
          Alerts
        </span>
        <NavBadge count={total} placement="corner" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 w-[min(100vw-2rem,20rem)] overflow-hidden rounded-xl border border-white/10 bg-slate-950/95 py-1 shadow-xl shadow-black/50 ring-1 ring-white/10 backdrop-blur-md ml-step-in"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-300">
              Needs attention
            </p>
            <span className="text-[11px] tabular-nums text-slate-500">
              {total} open
            </span>
          </div>

          {!data.items.length && (
            <p className="px-3 py-6 text-center text-sm text-slate-500">
              You’re all caught up.
            </p>
          )}

          <ul className="max-h-[min(60vh,22rem)] overflow-y-auto py-1">
            {data.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="btn-live mx-1.5 block rounded-lg px-2.5 py-2 hover:bg-white/10"
                >
                  <span className="flex items-start gap-2">
                    <span
                      className={`mt-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                        item.kind === "shortcut"
                          ? "bg-amber-500/20 text-amber-200"
                          : item.kind === "draft"
                            ? "bg-sky-500/20 text-sky-200"
                            : item.kind === "flag"
                              ? "bg-rose-500/20 text-rose-200"
                              : item.kind === "reset"
                                ? "bg-violet-500/20 text-violet-200"
                                : "bg-rose-500/20 text-rose-200"
                      }`}
                    >
                      {item.kind === "shortcut"
                        ? "Tip"
                        : item.kind === "draft"
                          ? "Draft"
                          : item.kind === "flag"
                            ? "Flag"
                            : item.kind === "reset"
                              ? "Reset"
                              : "Issue"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">
                        {item.detail}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {(data.openFeedback > 0 || pendingApprovals > 0) && (
            <div className="flex flex-col gap-0.5 border-t border-white/10 px-1.5 py-1.5">
              {pendingApprovals > 0 && (
                <Link
                  href="/instructor/approvals"
                  onClick={() => setOpen(false)}
                  className="btn-live rounded-lg px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-white/10"
                >
                  Review {pendingApprovals} approval
                  {pendingApprovals === 1 ? "" : "s"} →
                </Link>
              )}
              {data.openFeedback > 0 && (
                <Link
                  href="/instructor/feedback"
                  onClick={() => setOpen(false)}
                  className="btn-live rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-white/10"
                >
                  Open issues ({data.openFeedback}) →
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
