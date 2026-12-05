"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { contestPath } from "@/lib/contests";
import { MEET_LEVEL_LABEL } from "@/lib/meets";
import type {
  PracticeRecommendation,
  StudentPerformance,
} from "@/lib/student-performance";
import { StartPracticeButton } from "@/components/contest/StartPracticeButton";
import {
  FocusPlanPanel,
  MostMasteredPanel,
  MostMissedPanel,
  RecentSessionsPanel,
  StrengthsPanel,
  StrugglesPanel,
  SubjectRankingPanel,
  TopicRankingPanel,
} from "@/components/dashboard/panels/student-panels";

export type HomeAssignment = {
  id: string;
  title: string;
  contest: string;
  kind: string;
  dueAt: string | null;
  resumeSessionId: string | null;
};

export type HomeMeet = {
  title: string;
  level: string;
  meetAt: string;
};

export type StudentHomeTab = "today" | "progress" | "history";

const TABS: { id: StudentHomeTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "progress", label: "Progress" },
  { id: "history", label: "History" },
];

const CONTEST_FILTERS = [
  { id: "ALL", label: "All" },
  { id: "NUMBER_SENSE", label: "Number Sense" },
  { id: "CALCULATOR", label: "Calculator" },
  { id: "MATHEMATICS", label: "Math" },
] as const;

function filterPerformance(
  performance: StudentPerformance,
  contest: string
): StudentPerformance {
  if (contest === "ALL") return performance;
  return {
    ...performance,
    contests: performance.contests.filter((c) => c.contest === contest),
    topics: performance.topics.filter((t) => t.contest === contest),
    struggles: performance.struggles.filter((t) => t.contest === contest),
    strengths: performance.strengths.filter((t) => t.contest === contest),
    mostMissed: performance.mostMissed.filter((p) => p.contest === contest),
    mostMastered: performance.mostMastered.filter((p) => p.contest === contest),
    recentSessions: performance.recentSessions.filter(
      (s) => s.contest === contest
    ),
  };
}

export function StudentHomeTabs({
  performance,
  focus,
  readOnly = false,
  studentId,
  assignments = [],
  nextMeet = null,
  initialTab = "today",
}: {
  performance: StudentPerformance;
  focus: PracticeRecommendation;
  readOnly?: boolean;
  studentId?: string;
  assignments?: HomeAssignment[];
  nextMeet?: HomeMeet | null;
  initialTab?: StudentHomeTab;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<StudentHomeTab>(initialTab);
  const [contest, setContest] = useState<string>("ALL");
  const filtered = useMemo(
    () => filterPerformance(performance, contest),
    [performance, contest]
  );
  const trainHref = `/app/train/${contestPath(focus.contest)}`;
  const mockHref = "/app/practice-tests";

  function go(next: StudentHomeTab) {
    setTab(next);
    const url = next === "today" ? "/app" : `/app?tab=${next}`;
    router.replace(url, { scroll: false });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => go(t.id)}
            className={`lab-pill lab-pill-sm ${
              tab === t.id ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "today" ? (
        <div className="space-y-4">
          {assignments.map((a) => (
            <article
              key={a.id}
              className="rounded-2xl border border-amber-300/25 bg-amber-400/10 p-5"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-100">
                Coach assigned
              </p>
              <h2 className="mt-1 text-lg font-medium text-[var(--lab-ink,#f3f5fb)]">{a.title}</h2>
              <p className="mt-1 text-sm text-[var(--lab-dim,#c8c9ce)]">
                {a.kind} · {a.contest.replace(/_/g, " ")}
                {a.dueAt
                  ? ` · due ${new Date(a.dueAt).toLocaleString()}`
                  : ""}
              </p>
              <div className="mt-3">
                {readOnly ? (
                  <Link
                    href="/app/classwork"
                    className="text-sm font-medium text-[var(--lab-ink,#f3f5fb)] underline decoration-white/25 underline-offset-2"
                  >
                    Open classwork
                  </Link>
                ) : a.resumeSessionId ? (
                  <Link
                    href={`/app/session/${a.resumeSessionId}`}
                    className="lab-pill lab-pill-solid"
                  >
                    Resume
                  </Link>
                ) : (
                  <StartPracticeButton
                    contest={a.contest}
                    mode={a.kind === "MOCK" ? "CONTEST" : "DRILL"}
                    assignmentId={a.id}
                    label="Start"
                    className="lab-pill lab-pill-solid"
                  />
                )}
              </div>
            </article>
          ))}

          <FocusPlanPanel
            focus={focus}
            performance={performance}
            readOnly={readOnly}
            studentId={studentId}
          />

          {nextMeet ? (
            <p className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-[var(--lab-ink,#f3f5fb)]">
              Next meet: <strong>{nextMeet.title}</strong>
              <span className="text-[var(--lab-dim,#c8c9ce)]">
                {" "}
                · {MEET_LEVEL_LABEL[nextMeet.level] || nextMeet.level} ·{" "}
                {new Date(nextMeet.meetAt).toLocaleString()}
              </span>
            </p>
          ) : null}

          {!readOnly ? (
            <div className="grid gap-2 sm:grid-cols-3">
              <Link
                href={trainHref}
                className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm hover:bg-white/10"
              >
                <p className="font-medium text-[var(--lab-ink,#f3f5fb)]">Train topics</p>
                <p className="mt-0.5 text-xs text-[var(--lab-faint,#9a9ba3)]">
                  Learn / drill this contest
                </p>
              </Link>
              <Link
                href={mockHref}
                className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm hover:bg-white/10"
              >
                <p className="font-medium text-[var(--lab-ink,#f3f5fb)]">Full mock</p>
                <p className="mt-0.5 text-xs text-[var(--lab-faint,#9a9ba3)]">
                  Timed paper-style exam
                </p>
              </Link>
              <Link
                href="/app/library"
                className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm hover:bg-white/10"
              >
                <p className="font-medium text-[var(--lab-ink,#f3f5fb)]">Shortcuts</p>
                <p className="mt-0.5 text-xs text-[var(--lab-faint,#9a9ba3)]">
                  Tips and videos
                </p>
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "progress" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {CONTEST_FILTERS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setContest(c.id)}
                className={`lab-pill lab-pill-sm ${
                  contest === c.id ? "lab-pill-solid" : "lab-pill-ghost"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <SubjectRankingPanel
            performance={filtered}
            focus={focus}
            readOnly={readOnly}
            studentId={studentId}
          />
          <TopicRankingPanel
            performance={filtered}
            focus={focus}
            readOnly={readOnly}
            studentId={studentId}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <StrugglesPanel
              performance={filtered}
              focus={focus}
              readOnly={readOnly}
              studentId={studentId}
            />
            <StrengthsPanel
              performance={filtered}
              focus={focus}
              readOnly={readOnly}
              studentId={studentId}
            />
          </div>
        </div>
      ) : null}

      {tab === "history" ? (
        <div className="space-y-4">
          <RecentSessionsPanel
            performance={performance}
            focus={focus}
            readOnly={readOnly}
            studentId={studentId}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <MostMissedPanel
              performance={performance}
              focus={focus}
              readOnly={readOnly}
              studentId={studentId}
            />
            <MostMasteredPanel
              performance={performance}
              focus={focus}
              readOnly={readOnly}
              studentId={studentId}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
