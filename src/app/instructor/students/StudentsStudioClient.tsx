"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ContentWell,
  HeroActionButton,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import { ResetPasswordModal } from "@/components/admin/ResetPasswordModal";
import { formatPracticeTime } from "@/lib/performance-format";
import { importRoster } from "@/lib/season-actions";

export type StudioStudent = {
  id: string;
  name: string;
  username: string;
  xp: number;
  level: number;
  courses: string[];
  answers: number;
  correct: number;
  accuracy: number;
  sessions: number;
  practiceSec: number;
  lastActiveAt: string | null;
  readinessScore: number;
  contests: Array<{ contest: string; attempts: number; accuracy: number }>;
  signedContests: string[];
};

type SortKey =
  | "name"
  | "accuracy"
  | "sessions"
  | "answers"
  | "xp"
  | "recent"
  | "readiness";

const CONTEST_LABEL: Record<string, string> = {
  NUMBER_SENSE: "Number Sense",
  CALCULATOR: "Calculator",
  MATHEMATICS: "Mathematics",
};

export function StudentsStudioClient({
  students,
  summary,
  courses: courseOptions = [],
}: {
  students: StudioStudent[];
  courses?: { id: string; title: string }[];
  summary: {
    studentCount: number;
    activeLast7d: number;
    totalSessions: number;
    classAccuracy: number;
    totalAnswers: number;
  };
}) {
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("ALL");
  const [contest, setContest] = useState("ALL");
  const [activity, setActivity] = useState<"ALL" | "active7d" | "inactive">("ALL");
  const [sort, setSort] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [dockOpen, setDockOpen] = useState(true);
  const [importOpen, setImportOpen] = useState(false);

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) for (const c of s.courses) set.add(c);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [students]);

  const weekAgo = useMemo(() => Date.now() - 7 * 24 * 60 * 60 * 1000, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = students.filter((s) => {
      if (course !== "ALL" && !s.courses.includes(course)) return false;
      if (contest !== "ALL") {
        const signed = s.signedContests.includes(contest);
        const practiced = s.contests.some(
          (c) => c.contest === contest && c.attempts > 0
        );
        if (!signed && !practiced) return false;
      }
      if (activity === "active7d") {
        if (!s.lastActiveAt || new Date(s.lastActiveAt).getTime() < weekAgo) {
          return false;
        }
      }
      if (activity === "inactive") {
        if (s.lastActiveAt && new Date(s.lastActiveAt).getTime() >= weekAgo) {
          return false;
        }
      }
      if (!needle) return true;
      const hay = `${s.name} ${s.username} ${s.courses.join(" ")}`.toLowerCase();
      return hay.includes(needle);
    });

    list = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sort) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "accuracy":
          cmp = a.accuracy - b.accuracy;
          break;
        case "sessions":
          cmp = a.sessions - b.sessions;
          break;
        case "answers":
          cmp = a.answers - b.answers;
          break;
        case "xp":
          cmp = a.xp - b.xp;
          break;
        case "readiness":
          cmp = a.readinessScore - b.readinessScore;
          break;
        case "recent": {
          const ta = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
          const tb = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
          cmp = ta - tb;
          break;
        }
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [students, q, course, contest, activity, sort, sortDir, weekAgo]);

  const [resetTarget, setResetTarget] = useState<{
    id: string;
    name: string;
    username: string;
  } | null>(null);
  const [resetFlash, setResetFlash] = useState<string | null>(null);

  function openFilter(
    patch: Partial<{
      activity: typeof activity;
      course: string;
    }>
  ) {
    if (patch.activity) setActivity(patch.activity);
    if (patch.course) setCourse(patch.course);
    setDockOpen(true);
  }

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title="Students"
        titleAccent="Roster"
        description="Search and filter your class like Content Studio. Open a student to review sessions and override grades."
        stats={[
          {
            label: "students",
            value: summary.studentCount,
            tone: "text-indigo-300",
          },
          {
            label: "active 7d",
            value: summary.activeLast7d,
            tone: "text-teal-300",
          },
          {
            label: "sessions",
            value: summary.totalSessions,
            tone: "text-violet-300",
          },
          {
            label: "class accuracy",
            value: summary.totalAnswers ? `${summary.classAccuracy}%` : "—",
            tone: "text-emerald-300",
          },
        ]}
        actions={
          <HeroActions>
            <HeroActionButton
              active={dockOpen}
              icon="⌕"
              onClick={() => {
                setDockOpen((o) => !o);
                setImportOpen(false);
              }}
              aria-expanded={dockOpen}
            >
              {dockOpen ? "Hide Filters" : "Search & Filter"}
            </HeroActionButton>
            {courseOptions.length ? (
              <HeroActionButton
                active={importOpen}
                icon="+"
                onClick={() => {
                  setImportOpen((o) => !o);
                  if (!importOpen) setDockOpen(false);
                }}
                aria-expanded={importOpen}
              >
                Import roster
              </HeroActionButton>
            ) : null}
          </HeroActions>
        }
      >
        {importOpen ? (
          <form
            action={importRoster}
            className="rounded-xl border border-white/10 bg-white/[0.06] p-3 sm:p-3.5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-200/90">
              Bulk roster
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              One student per line: <span className="text-slate-300">Name, username</span>.
              New accounts start with password{" "}
              <code className="rounded bg-white/10 px-1 text-slate-200">mathlab123</code>
              — have them change it under Account.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-[13rem_1fr_auto] sm:items-end">
              <label className="text-[11px] font-medium text-slate-400">
                Course
                <select
                  name="courseId"
                  className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-950/40 px-2.5 py-2 text-sm text-white"
                >
                  {courseOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] font-medium text-slate-400">
                Students
                <textarea
                  name="paste"
                  rows={3}
                  required
                  className="mt-0.5 w-full rounded-lg border border-white/15 bg-slate-950/40 px-2.5 py-2 font-mono text-xs text-white"
                  placeholder="Jordan Lee, jordan"
                />
              </label>
              <button type="submit" className="lab-pill lab-pill-solid">
                Import
              </button>
            </div>
          </form>
        ) : null}
      </PageHero>

      <ContentWell className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openFilter({ activity: "ALL" })}
            className={`lab-pill lab-pill-sm ${
              activity === "ALL" ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            All ({students.length})
          </button>
          <button
            type="button"
            onClick={() => openFilter({ activity: "active7d" })}
            className={`lab-pill lab-pill-sm ${
              activity === "active7d" ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            Active 7d ({summary.activeLast7d})
          </button>
          <button
            type="button"
            onClick={() => openFilter({ activity: "inactive" })}
            className={`lab-pill lab-pill-sm ${
              activity === "inactive" ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            Quiet
          </button>
        </div>

        {dockOpen ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="relative min-w-[14rem] flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--lab-faint)]">
                  ⌕
                </span>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search name, username, course…"
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b10] py-2 pl-9 pr-9 text-sm text-[color:var(--lab-ink)] outline-none focus:border-[rgba(77,138,255,0.45)]"
                />
                {q ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQ("")}
                    className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--lab-faint)] hover:bg-white/10"
                  >
                    ×
                  </button>
                ) : null}
              </label>

              <label className="text-xs font-medium text-[color:var(--lab-dim)]">
                Course
                <select
                  className="mt-0.5 block rounded-lg border border-white/10 bg-[#0b0b10] px-2 py-2 text-sm text-[color:var(--lab-ink)]"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                >
                  <option value="ALL">All courses</option>
                  {courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-[color:var(--lab-dim)]">
                Contest
                <select
                  className="mt-0.5 block rounded-lg border border-white/10 bg-[#0b0b10] px-2 py-2 text-sm text-[color:var(--lab-ink)]"
                  value={contest}
                  onChange={(e) => setContest(e.target.value)}
                >
                  <option value="ALL">All contests</option>
                  <option value="NUMBER_SENSE">Number Sense</option>
                  <option value="CALCULATOR">Calculator</option>
                  <option value="MATHEMATICS">Mathematics</option>
                </select>
              </label>

              <label className="text-xs font-medium text-[color:var(--lab-dim)]">
                Sort
                <select
                  className="mt-0.5 block rounded-lg border border-white/10 bg-[#0b0b10] px-2 py-2 text-sm text-[color:var(--lab-ink)]"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                >
                  <option value="name">Name</option>
                  <option value="accuracy">Accuracy</option>
                  <option value="sessions">Sessions</option>
                  <option value="answers">Answers</option>
                  <option value="xp">XP</option>
                  <option value="readiness">Readiness</option>
                  <option value="recent">Last active</option>
                </select>
              </label>

              <button
                type="button"
                className="lab-pill lab-pill-sm lab-pill-ghost"
                onClick={() =>
                  setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                }
              >
                {sortDir === "asc" ? "Asc ↑" : "Desc ↓"}
              </button>

              <p className="ml-auto self-center text-xs tabular-nums text-[color:var(--lab-dim)]">
                Showing <strong className="text-[color:var(--lab-ink)]">{filtered.length}</strong>
              </p>
            </div>
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.06] text-[11px] font-semibold uppercase tracking-wide text-[color:var(--lab-faint)]">
              <tr>
                <th className="px-3 py-2.5">Student</th>
                <th className="px-3 py-2.5">Courses</th>
                <th className="px-3 py-2.5">Signed up</th>
                <th className="px-3 py-2.5">Accuracy</th>
                <th className="px-3 py-2.5">Sessions</th>
                <th className="px-3 py-2.5">Practice</th>
                <th className="px-3 py-2.5">Last active</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr
                  key={s.id}
                  className="border-t border-white/[0.06]"
                >
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-[color:var(--lab-ink)]">{s.name}</div>
                    <div className="text-[11px] text-[color:var(--lab-dim)]">{s.username}</div>
                    <div className="mt-0.5 text-[10px] text-[color:var(--lab-faint)]">
                      L{s.level} · {s.xp} XP
                      {s.contests
                        .filter((c) => c.attempts > 0)
                        .map(
                          (c) =>
                            ` · ${CONTEST_LABEL[c.contest] || c.contest} ${c.accuracy}%`
                        )
                        .join("")}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[color:var(--lab-dim)]">
                    {s.courses.length ? s.courses.join(", ") : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    {s.signedContests.length ? (
                      <div className="flex flex-wrap gap-1">
                        {s.signedContests.map((c) => (
                          <span
                            key={c}
                            className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[color:var(--lab-ink)]"
                          >
                            {CONTEST_LABEL[c] || c}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-[color:var(--lab-faint)]">Not yet</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {s.answers ? (
                      <span
                        className={
                          s.accuracy >= 80
                            ? "font-semibold text-[#6ee7b7]"
                            : s.accuracy < 60
                              ? "font-semibold text-[#fb7185]"
                              : "text-[color:var(--lab-ink)]"
                        }
                      >
                        {s.accuracy}%
                      </span>
                    ) : (
                      "—"
                    )}
                    <div className="text-[10px] text-[color:var(--lab-faint)]">
                      {s.correct}/{s.answers}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-[color:var(--lab-ink)]">
                    {s.sessions}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[color:var(--lab-dim)]">
                    {formatPracticeTime(s.practiceSec)}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[color:var(--lab-dim)]">
                    {s.lastActiveAt
                      ? new Date(s.lastActiveAt).toLocaleString()
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        className="lab-pill lab-pill-sm lab-pill-ghost"
                        onClick={() =>
                          setResetTarget({
                            id: s.id,
                            name: s.name,
                            username: s.username,
                          })
                        }
                      >
                        Reset pw
                      </button>
                      <Link
                        href={`/instructor/students/${s.id}`}
                        className="lab-pill lab-pill-sm lab-pill-solid"
                      >
                        Open
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-10 text-center text-sm text-[color:var(--lab-dim)]"
                  >
                    No students match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {resetFlash ? (
          <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-[#6ee7b7]">
            {resetFlash}
          </p>
        ) : null}
      </ContentWell>

      <ResetPasswordModal
        target={resetTarget}
        onClose={() => setResetTarget(null)}
        onSuccess={(msg) => {
          setResetFlash(msg);
          window.setTimeout(() => setResetFlash(null), 5000);
        }}
      />
    </PageShell>
  );
}
