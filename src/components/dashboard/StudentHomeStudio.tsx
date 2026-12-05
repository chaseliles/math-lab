"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  HeroActionButton,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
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
import type {
  HomeAssignment,
  HomeMeet,
  StudentHomeTab,
} from "@/components/dashboard/StudentHomeTabs";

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

export function StudentHomeStudio({
  displayName,
  courseTitle,
  performance,
  focus,
  assignments,
  nextMeet,
  daysToMeet,
  showTour,
  signedContests,
  initialTab = "today",
}: {
  displayName: string;
  courseTitle: string | null;
  performance: StudentPerformance;
  focus: PracticeRecommendation;
  assignments: HomeAssignment[];
  nextMeet: HomeMeet | null;
  daysToMeet: number | null;
  showTour: boolean;
  signedContests: string[];
  initialTab?: StudentHomeTab;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<StudentHomeTab>(initialTab);
  const [filter, setFilter] = useState("ALL");
  const filtered = useMemo(
    () => filterPerformance(performance, filter),
    [performance, filter]
  );
  const trainHref = `/app/train/${contestPath(focus.contest)}`;

  function go(next: StudentHomeTab) {
    setTab(next);
    router.replace(next === "today" ? "/app" : `/app?tab=${next}`, {
      scroll: false,
    });
  }

  return (
    <PageShell>
      <PageHero
        accent="student"
        badge={courseTitle ? `Home · ${courseTitle}` : "Home"}
        title="Welcome,"
        titleAccent={displayName}
        description="Today is your next step. Progress and History open from the buttons on the right."
        stats={[
          {
            label: "accuracy",
            value: performance.overall.answers
              ? `${performance.overall.accuracy}%`
              : "—",
            tone: "text-emerald-300",
          },
          {
            label: "sessions",
            value: performance.overall.sessions,
            tone: "text-indigo-300",
          },
          {
            label: "answers",
            value: performance.overall.answers,
            tone: "text-teal-300",
          },
          {
            label: "XP",
            value: performance.overall.xp,
            tone: "text-sky-300",
          },
        ]}
        actions={
          <HeroActions>
            <HeroActionButton
              active={tab === "today"}
              icon="★"
              onClick={() => go("today")}
              aria-expanded={tab === "today"}
            >
              Today
            </HeroActionButton>
            <HeroActionButton
              active={tab === "progress"}
              icon="▦"
              onClick={() => go("progress")}
              aria-expanded={tab === "progress"}
            >
              Progress
            </HeroActionButton>
            <HeroActionButton
              active={tab === "history"}
              icon="↺"
              onClick={() => go("history")}
              aria-expanded={tab === "history"}
            >
              History
            </HeroActionButton>
            {showTour ? (
              <HeroActionLink
                href="/app/tour"
                icon="→"
                className="ml-new-user-tour-hero"
              >
                Demo Tour
              </HeroActionLink>
            ) : null}
            {assignments.length ? (
              <HeroActionLink href="/app/classwork" icon="!">
                New assignment
              </HeroActionLink>
            ) : null}
          </HeroActions>
        }
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <Link
            href={signedContests.length ? trainHref : "/app/contests"}
            className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3 hover:bg-white/10"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-base text-teal-200">
              ◎
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">
                Train
              </span>
              <span className="mt-0.5 block text-xs text-slate-400">
                Learn and drill by topic
              </span>
            </span>
          </Link>
          <Link
            href="/app/practice-tests"
            className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3 hover:bg-white/10"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-base text-amber-200">
              ⏱
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">
                Full mock
              </span>
              <span className="mt-0.5 block text-xs text-slate-400">
                Timed paper-style exam
              </span>
            </span>
          </Link>
          <Link
            href="/app/library"
            className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3 hover:bg-white/10"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-base text-violet-200">
              ⚡
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">
                Shortcuts
              </span>
              <span className="mt-0.5 block text-xs text-slate-400">
                Tips and videos
              </span>
            </span>
          </Link>
        </div>
        {nextMeet && daysToMeet != null ? (
          <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wide text-teal-200">
              {daysToMeet === 0 ? "Meet day" : `${daysToMeet} days out`}
            </p>
            <p className="text-sm font-semibold text-white">{nextMeet.title}</p>
            <p className="text-xs text-slate-400">
              {MEET_LEVEL_LABEL[nextMeet.level] || nextMeet.level}
            </p>
          </div>
        ) : null}
      </PageHero>

      {tab === "today" ? (
        <div className="space-y-4">
          {!signedContests.length ? (
            <Link
              href="/app/contests"
              className="studio-well block"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-semibold text-[#0a0a0c]">
                  Σ
                </span>
                <span className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
                    First step
                  </span>
                  <span className="mt-0.5 block text-lg font-medium text-[var(--lab-ink,#f3f5fb)]">
                    Choose your events
                  </span>
                  <span className="mt-1 block text-sm font-light leading-relaxed text-[var(--lab-dim,#c8c9ce)]">
                    Number Sense, Calculator, Math — pick what you will
                    compete in so Today only shows those.
                  </span>
                  <span className="mt-3 inline-flex text-sm font-medium text-[var(--lab-ink,#f3f5fb)]">
                    Open contests →
                  </span>
                </span>
              </div>
            </Link>
          ) : null}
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
                {a.dueAt ? ` · due ${new Date(a.dueAt).toLocaleString()}` : ""}
              </p>
              <div className="mt-3">
                {a.resumeSessionId ? (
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
          {signedContests.length ? (
            <FocusPlanPanel
              focus={focus}
              performance={performance}
              readOnly={false}
            />
          ) : null}
        </div>
      ) : null}

      {tab === "progress" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className={`lab-pill lab-pill-sm ${
                filter === "ALL" ? "lab-pill-solid" : "lab-pill-ghost"
              }`}
            >
              All
            </button>
            {signedContests.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setFilter(c)}
                className={`lab-pill lab-pill-sm ${
                  filter === c ? "lab-pill-solid" : "lab-pill-ghost"
                }`}
              >
                {c.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <SubjectRankingPanel
            performance={filtered}
            focus={focus}
          />
          <TopicRankingPanel performance={filtered} focus={focus} />
          <div className="grid gap-4 lg:grid-cols-2">
            <StrugglesPanel performance={filtered} focus={focus} />
            <StrengthsPanel performance={filtered} focus={focus} />
          </div>
        </div>
      ) : null}

      {tab === "history" ? (
        <div className="space-y-4">
          <RecentSessionsPanel performance={performance} focus={focus} />
          <div className="grid gap-4 lg:grid-cols-2">
            <MostMissedPanel performance={performance} focus={focus} />
            <MostMasteredPanel performance={performance} focus={focus} />
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
