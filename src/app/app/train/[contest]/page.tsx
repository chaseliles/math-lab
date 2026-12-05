import Link from "next/link";
import { notFound } from "next/navigation";
import { parseContest, CONTESTS } from "@/lib/contests";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { TrainModeLauncher } from "@/components/contest/TrainModeLauncher";
import { TopicPracticeCard } from "@/components/contest/TopicPracticeCard";
import { ContentWell, PageShell } from "@/components/ui/PageHero";
import {
  enabledTopics,
  getContestTheme,
  themeToHeroPalette,
  topicCounts,
} from "@/lib/course-settings";
import { getStudentCourseContext } from "@/lib/course-context";
import { buildStudentPerformance } from "@/lib/student-performance";

export default async function TrainContestPage({
  params,
  searchParams,
}: {
  params: Promise<{ contest: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { contest: raw } = await params;
  const sp = await searchParams;
  const contest = parseContest(raw);
  if (!contest) notFound();
  const meta = CONTESTS[contest];

  const modeRaw = String(sp.mode || "").toUpperCase();
  const presetMode =
    modeRaw === "LEARN" || modeRaw === "DRILL" || modeRaw === "SPEED"
      ? (modeRaw as "LEARN" | "DRILL" | "SPEED")
      : undefined;
  const topicsParam = String(sp.topics || "");
  const preset = {
    mode: presetMode,
    count: sp.count != null ? Number(sp.count) : undefined,
    minutes: sp.minutes != null ? Number(sp.minutes) : undefined,
    topics: topicsParam
      ? topicsParam.split(",").map((t) => t.trim()).filter(Boolean)
      : undefined,
    diffMin: sp.diffMin != null ? Number(sp.diffMin) : undefined,
    diffMax: sp.diffMax != null ? Number(sp.diffMax) : undefined,
    open: sp.smart === "1" || sp.smart === "true" || !!presetMode,
  };

  const { settings, courseTitle } = await getStudentCourseContext(user.id);
  const theme = getContestTheme(settings, contest);
  const palette = themeToHeroPalette(theme);
  const topics = enabledTopics(settings, contest);

  const contestOn = settings.contests[contest]?.enabled !== false;

  const { studentPublishedProblemWhere } = await import("@/lib/course-bank");
  const bankScope = await studentPublishedProblemWhere(user.id);
  const [counts, performance] = await Promise.all([
    prisma.problemBankItem.groupBy({
      by: ["topic"],
      where: {
        contest,
        ...bankScope,
        ...(topics.length ? { topic: { in: topics } } : {}),
      },
      _count: true,
    }),
    buildStudentPerformance(user.id, { contest }),
  ]);
  const byTopic = Object.fromEntries(
    counts.map((c) => [c.topic || "General", c._count])
  );
  const total = counts.reduce((s, c) => s + c._count, 0);
  const topicStats = new Map(
    performance.topics
      .filter((t) => t.contest === contest)
      .map((t) => [t.topic, t])
  );

  // Sensible SPEED default minutes from contest length × typical set size
  const defaultSpeedMinutes = Math.max(
    3,
    Math.min(
      20,
      Math.round((meta.timeLimitSec / meta.problemCount) * 20 * 1.2) / 60
    )
  );

  return (
    <PageShell>
      <TrainModeLauncher
        contest={contest}
        topics={topics}
        topicCounts={byTopic}
        defaultLearnCount={5}
        defaultDrillCount={10}
        defaultSpeedCount={20}
        defaultSpeedMinutes={Math.max(1, Math.round(defaultSpeedMinutes))}
        fullTestLabel="Full Mock Test"
        fullTestClassName="lab-pill lab-pill-solid w-full justify-start disabled:opacity-50"
        preset={preset}
        palette={palette}
        badge={
          courseTitle
            ? `${courseTitle} · ${meta.shortName}`
            : `Training hub · ${meta.shortName}`
        }
        title={meta.name}
        titleAccent="Practice"
        description={
          <>
            {meta.description}{" "}
            <Link
              href="/app/contests"
              className={`font-medium underline-offset-2 hover:underline ${theme.badge}`}
            >
              All contests →
            </Link>
            {!contestOn ? (
              <span className="mt-1 block text-amber-300/90">
                This contest is disabled in your course settings — ask your
                instructor if you expected it to be available.
              </span>
            ) : null}
          </>
        }
        stats={[
          {
            label: "published",
            value: total,
            tone: theme.statTone,
          },
          {
            label: "full test",
            value: `${meta.problemCount} Q`,
            tone: theme.statTone,
          },
          {
            label: "time",
            value: `${Math.round(meta.timeLimitSec / 60)} min`,
            tone: theme.statTone,
          },
          {
            label: "topics",
            value: topics.length,
            tone: theme.statTone,
          },
        ]}
      />

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Practice by topic
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Color shows how you&apos;re doing — sparkle when you hit Guru.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
            <span className="rounded-full border border-violet-300/30 bg-violet-400/15 px-2 py-0.5 text-violet-100">
              Guru ≥90%
            </span>
            <span className="rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2 py-0.5 text-emerald-100">
              Strong ≥75%
            </span>
            <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2 py-0.5 text-amber-100">
              Developing
            </span>
            <span className="rounded-full border border-rose-300/30 bg-rose-400/15 px-2 py-0.5 text-rose-100">
              Needs work &lt;50%
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.08] px-2 py-0.5 text-[var(--lab-dim,#c8c9ce)]">
              No data
            </span>
          </div>
        </div>
        <ContentWell>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => {
              const countsCfg = topicCounts(settings, contest, topic);
              const n = byTopic[topic] || 0;
              const stat = topicStats.get(topic) || null;
              return (
                <TopicPracticeCard
                  key={topic}
                  contest={contest}
                  topic={topic}
                  bankCount={n}
                  notes={
                    settings.contests[contest]?.topics[topic]?.notes || ""
                  }
                  learnCount={countsCfg.learnCount}
                  drillCount={countsCfg.drillCount}
                  gradientClass={theme.gradient}
                  stat={stat}
                />
              );
            })}
            {!topics.length && (
              <p className="col-span-full rounded-xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-[var(--lab-dim,#c8c9ce)]">
                No topics enabled for this contest in your course.
              </p>
            )}
          </div>
        </ContentWell>
      </section>
    </PageShell>
  );
}
