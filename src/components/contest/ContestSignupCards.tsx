"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CONTESTS, contestPath, type ContestMeta } from "@/lib/contests";
import { saveStudentContestSignups } from "@/lib/account-actions";
import { contestSignupLabel } from "@/lib/student-contests";
import { ContestIcon } from "@/components/contest/ContestIcon";

export function ContestSignupCards({
  courseId,
  courseEnabled,
  initialSignups,
  showTrain = true,
  onChange,
}: {
  courseId: string | null;
  courseEnabled: string[];
  initialSignups: string[];
  themes: Record<string, { gradient: string; soft: string }>;
  showTrain?: boolean;
  onChange?: (ids: string[]) => void;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(initialSignups);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const savedKey = [...initialSignups].sort().join(",");
  const latestIds = useRef(initialSignups);
  const saving = useRef(false);
  const queued = useRef(false);

  useEffect(() => {
    setPicked(initialSignups);
    latestIds.current = initialSignups;
  }, [savedKey, initialSignups]);

  const list = courseEnabled
    .map((id) => CONTESTS[id as keyof typeof CONTESTS])
    .filter(Boolean) as ContestMeta[];

  function persist(ids: string[]) {
    if (!courseId) return;
    latestIds.current = ids;
    if (saving.current) {
      queued.current = true;
      return;
    }
    saving.current = true;
    start(async () => {
      try {
        do {
          queued.current = false;
          const current = latestIds.current;
          const fd = new FormData();
          fd.set("courseId", courseId);
          fd.set("contests", current.join(","));
          await saveStudentContestSignups(fd);
          setMsg(
            current.length
              ? `Saved · ${current.map(contestSignupLabel).join(" · ")}`
              : "Saved · pick at least one so Home and mocks can filter"
          );
        } while (queued.current);
        router.refresh();
      } finally {
        saving.current = false;
      }
    });
  }

  function toggle(id: string) {
    const next = picked.includes(id)
      ? picked.filter((x) => x !== id)
      : [...picked, id];
    setPicked(next);
    onChange?.(next);
    setMsg(null);
    persist(next);
  }

  return (
    <div className="space-y-3">
      {!courseId ? (
        <p className="studio-well px-4 py-8 text-center text-sm text-[var(--lab-dim,#c8c9ce)]">
          Join a course first, then you can pick events.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {list.map((c) => {
            const on = picked.includes(c.id);
            return (
              <div
                key={c.id}
                className={`relative overflow-hidden rounded-2xl border bg-[#12121a] p-5 transition ${
                  on
                    ? "border-white/30 ring-1 ring-white/20"
                    : "border-white/10"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#0a0a0c]">
                    <ContestIcon contest={c.id} className="h-5 w-5" />
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle(c.id)}
                    className={`lab-pill lab-pill-sm ${
                      on ? "lab-pill-solid" : "lab-pill-ghost"
                    }`}
                  >
                    {on ? "Competing" : "Select"}
                  </button>
                </div>
                <h2 className="mt-3 text-lg font-medium">
                  {c.name}
                </h2>
                <p className="mt-1.5 text-sm font-light leading-relaxed text-[var(--lab-dim,#c8c9ce)]">
                  {c.description}
                </p>
                <p
                  className="mt-3 inline-flex rounded-full border border-white/10 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--lab-dim,#c8c9ce)]"
                >
                  {Math.round(c.timeLimitSec / 60)} min · {c.problemCount} Q
                </p>
                {showTrain ? (
                  <div className="mt-4">
                    <Link
                      href={`/app/train/${contestPath(c.id)}`}
                      className="text-sm font-medium underline decoration-white/25 underline-offset-2"
                    >
                      Train this event →
                    </Link>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      {courseId && list.length ? (
        <p className="text-sm text-slate-600" aria-live="polite">
          {pending
            ? "Saving…"
            : msg || "Tap Competing to add or drop an event. Mocks update right away."}
        </p>
      ) : null}
    </div>
  );
}
