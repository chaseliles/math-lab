"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { ContentWell } from "@/components/ui/PageHero";
import { FocusPracticeCard } from "@/components/progress/FocusPracticeCard";
import {
  MasteryBar,
  accuracyTextClass,
} from "@/components/progress/MasteryBar";
import { contestPath, CONTESTS } from "@/lib/contests";
import type {
  PracticeRecommendation,
  StudentPerformance,
} from "@/lib/student-performance";
import {
  contestDisplayName,
  contestLabel,
} from "@/lib/performance-format";
import { recommendationToTrainQuery } from "@/lib/train-query";

export type StudentPanelProps = {
  performance: StudentPerformance;
  focus: PracticeRecommendation;
  readOnly?: boolean;
  /** When instructor is viewing a student, session Review links here */
  studentId?: string;
};

export function FocusPlanPanel({
  focus,
  performance,
  readOnly,
}: StudentPanelProps) {
  return (
    <FocusPracticeCard
      focus={focus}
      coldStart={performance.coldStart}
      readOnly={readOnly}
    />
  );
}

export function SubjectRankingPanel({ performance }: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">Subject ranking</h2>
      <div className="grid items-stretch gap-3 md:grid-cols-3">
        {performance.contests.map((c) => {
          const meta = CONTESTS[c.contest];
          return (
            <Card
              key={c.contest}
              className="flex h-full flex-col !border-white/10 !bg-white/[0.04] !shadow-none"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
                    {c.rank != null ? `Rank #${c.rank}` : "Unranked"}
                  </p>
                  <h3 className="font-medium">
                    {meta?.name || contestDisplayName(c.contest)}
                  </h3>
                </div>
                <span
                  className={`text-lg font-bold tabular-nums ${accuracyTextClass(c.accuracy)}`}
                >
                  {c.accuracy}%
                </span>
              </div>
              <MasteryBar accuracy={c.accuracy} className="mt-3" />
              <p className="mt-2 text-xs text-[var(--lab-dim,#c8c9ce)]">
                {c.attempts} answers · {c.sessions} sessions · avg score{" "}
                {c.avgScorePct}%
              </p>
              <div className="mt-2 min-h-[2.5rem] flex-1 space-y-1">
                {c.weakTopics.length ? (
                  <p className="text-xs text-[var(--lab-dim,#c8c9ce)]">
                    <span className="font-semibold text-rose-300">Focus:</span>{" "}
                    {c.weakTopics.join(", ")}
                  </p>
                ) : null}
                {c.strongTopics.length ? (
                  <p className="text-xs text-[var(--lab-dim,#c8c9ce)]">
                    <span className="font-semibold text-emerald-300">
                      Strong:
                    </span>{" "}
                    {c.strongTopics.join(", ")}
                  </p>
                ) : null}
              </div>
              <Link
                href={`/app/train/${contestPath(c.contest)}`}
                className="mt-auto inline-block pt-3 text-sm font-medium underline decoration-white/25 underline-offset-2"
              >
                Train {meta?.name || "→"}
              </Link>
            </Card>
          );
        })}
        {!performance.contests.length && (
          <p className="col-span-full text-sm text-[var(--lab-dim,#c8c9ce)]">
            Complete a practice session to rank subjects.
          </p>
        )}
      </div>
    </ContentWell>
  );
}

export function TopicRankingPanel({ performance }: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">Topic ranking</h2>
      <div className="overflow-x-auto no-scrollbar">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
            <tr>
              <th className="py-2 pr-2">Rank</th>
              <th className="pr-2">Topic</th>
              <th className="pr-2">Contest</th>
              <th className="pr-2">Accuracy</th>
              <th className="pr-2">Attempts</th>
              <th className="pr-2">Trend</th>
              <th className="w-28">Mastery</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {performance.topics.map((t) => (
              <tr
                key={`${t.contest}|${t.topic}`}
                className="border-t border-white/8"
              >
                <td className="py-2.5 pr-2 font-medium tabular-nums">
                  {t.rank != null ? `#${t.rank}` : "—"}
                </td>
                <td className="pr-2 font-medium">{t.topic}</td>
                <td className="pr-2 text-[var(--lab-dim,#c8c9ce)]">
                  {contestLabel(t.contest)}
                </td>
                <td
                  className={`pr-2 font-semibold tabular-nums ${accuracyTextClass(t.accuracy)}`}
                >
                  {t.accuracy}%
                </td>
                <td className="pr-2 tabular-nums text-[var(--lab-dim,#c8c9ce)]">
                  {t.correct}/{t.attempts}
                  {!t.ranked ? (
                    <span className="ml-1 text-[10px] text-[var(--lab-faint,#9a9ba3)]">
                      (need 3+)
                    </span>
                  ) : null}
                </td>
                <td className="pr-2 text-xs font-semibold uppercase text-[var(--lab-faint,#9a9ba3)]">
                  {trendLabel(t.trend)}
                </td>
                <td className="pr-2">
                  <MasteryBar accuracy={t.accuracy} />
                </td>
                <td className="text-right">
                  <Link
                    href={`/app/train/${contestPath(t.contest)}?mode=DRILL&topics=${encodeURIComponent(t.topic)}&smart=1`}
                    className="text-xs font-medium underline decoration-white/25 underline-offset-2"
                  >
                    Practice
                  </Link>
                </td>
              </tr>
            ))}
            {!performance.topics.length && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[var(--lab-dim,#c8c9ce)]">
                  No graded answers yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </ContentWell>
  );
}

export function StrugglesPanel({ performance }: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">Struggles</h2>
      <div className="space-y-2">
        {performance.struggles.map((t) => (
          <TopicPill
            key={`w-${t.contest}-${t.topic}`}
            topic={t.topic}
            contest={t.contest}
            accuracy={t.accuracy}
            attempts={t.attempts}
            tone="weak"
          />
        ))}
        {!performance.struggles.length && (
          <p className="text-sm text-[var(--lab-dim,#c8c9ce)]">
            No weak topics yet — keep practicing.
          </p>
        )}
      </div>
    </ContentWell>
  );
}

export function StrengthsPanel({ performance }: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">Strengths</h2>
      <div className="space-y-2">
        {performance.strengths.map((t) => (
          <TopicPill
            key={`s-${t.contest}-${t.topic}`}
            topic={t.topic}
            contest={t.contest}
            accuracy={t.accuracy}
            attempts={t.attempts}
            tone="strong"
          />
        ))}
        {!performance.strengths.length && (
          <p className="text-sm text-[var(--lab-dim,#c8c9ce)]">
            Strengths appear after a few solid attempts per topic.
          </p>
        )}
      </div>
    </ContentWell>
  );
}

export function MostMissedPanel({ performance }: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">
        Questions most missed
      </h2>
      <ProblemList
        items={performance.mostMissed}
        empty="No repeated misses yet."
      />
    </ContentWell>
  );
}

export function MostMasteredPanel({ performance }: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">
        Questions you nail
      </h2>
      <ProblemList
        items={performance.mostMastered}
        empty="Mastered items show up after 2+ correct attempts."
      />
    </ContentWell>
  );
}

export function RecentSessionsPanel({
  performance,
  readOnly,
  studentId,
}: StudentPanelProps) {
  return (
    <ContentWell>
      <h2 className="mb-3 text-lg font-medium tracking-tight">Recent sessions</h2>
      <div className="overflow-x-auto no-scrollbar">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-[var(--lab-faint,#9a9ba3)]">
            <tr>
              <th className="py-2">Contest</th>
              <th>Mode</th>
              <th>Score</th>
              <th>Date</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {performance.recentSessions.map((s) => {
              const href =
                readOnly && studentId
                  ? `/instructor/students/${studentId}/sessions/${s.id}`
                  : `/app/session/${s.id}`;
              return (
              <tr key={s.id} className="border-t border-white/8">
                <td className="py-2 font-medium">
                  {contestLabel(s.contest)}
                </td>
                <td>{s.mode}</td>
                <td className="tabular-nums">
                  {s.totalScore}/{s.maxPossible}
                </td>
                <td className="text-[var(--lab-dim,#c8c9ce)]">
                  {s.submittedAt
                    ? new Date(s.submittedAt).toLocaleString()
                    : "—"}
                </td>
                <td className="text-right">
                  <Link
                    href={href}
                    className="text-xs font-medium underline decoration-white/25 underline-offset-2"
                  >
                    Review
                  </Link>
                </td>
              </tr>
              );
            })}
            {!performance.recentSessions.length && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-[var(--lab-dim,#c8c9ce)]">
                  No submitted sessions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </ContentWell>
  );
}

function trendLabel(t: string) {
  if (t === "up") return "↑ up";
  if (t === "down") return "↓ down";
  if (t === "flat") return "→ flat";
  return "new";
}

function TopicPill({
  topic,
  contest,
  accuracy,
  attempts,
  tone,
}: {
  topic: string;
  contest: import("@prisma/client").ContestType;
  accuracy: number;
  attempts: number;
  tone: "weak" | "strong";
}) {
  const q = recommendationToTrainQuery({
    contest,
    mode: tone === "weak" ? "LEARN" : "DRILL",
    problemCount: tone === "weak" ? 6 : 10,
    timeLimitSec: null,
    topics: [topic],
    difficultyMin: tone === "weak" ? 1 : 2,
    difficultyMax: tone === "weak" ? 3 : 5,
    rationale: "",
    confidence: "medium",
  });
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
        tone === "weak"
          ? "border-rose-300/25 bg-rose-400/10"
          : "border-emerald-300/25 bg-emerald-400/10"
      }`}
    >
      <div>
        <p className="font-medium">{topic}</p>
        <p className="text-xs text-[var(--lab-dim,#c8c9ce)]">
          {contestLabel(contest)} · {accuracy}% · {attempts} attempts
        </p>
      </div>
      <Link
        href={`/app/train/${contestPath(contest)}?${q}`}
        className="text-xs font-medium underline decoration-white/25 underline-offset-2"
      >
        Practice
      </Link>
    </div>
  );
}

function ProblemList({
  items,
  empty,
}: {
  items: StudentPerformance["mostMissed"];
  empty: string;
}) {
  if (!items.length) {
    return <p className="text-sm text-[var(--lab-dim,#c8c9ce)]">{empty}</p>;
  }
  return (
    <ul className="space-y-2">
      {items.map((p) => (
        <li
          key={p.problemId}
          className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--lab-dim,#c8c9ce)]">
              {contestLabel(p.contest)} · {p.topic} · d{p.difficulty}
            </span>
            <span
              className={`font-bold tabular-nums ${accuracyTextClass(p.accuracy)}`}
            >
              {p.correct}/{p.attempts} · {p.accuracy}%
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-sm">
            {p.promptPreview || "Problem"}
          </p>
          <Link
            href={`/app/train/${contestPath(p.contest)}?mode=LEARN&topics=${encodeURIComponent(p.topic)}&count=6`}
            className="mt-1.5 inline-block text-xs font-medium underline decoration-white/25 underline-offset-2"
          >
            Drill this topic
          </Link>
        </li>
      ))}
    </ul>
  );
}
