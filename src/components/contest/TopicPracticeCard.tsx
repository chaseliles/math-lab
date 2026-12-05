import { StartPracticeButton } from "@/components/contest/StartPracticeButton";
import {
  MasteryBar,
  accuracyTextClass,
} from "@/components/progress/MasteryBar";
import type { TopicStat } from "@/lib/student-performance";
import { masteryBand, type MasteryBand } from "@/lib/performance-format";
import { cn } from "@/lib/utils";

type Band = "none" | MasteryBand;

function bandFromStat(stat: TopicStat | null | undefined): Band {
  if (!stat || stat.attempts === 0) return "none";
  // Guru needs solid sample size so a lucky streak doesn't sparkle forever
  const band = masteryBand(stat.accuracy);
  if (band === "guru" && stat.attempts < 5) return "high";
  return band;
}

const BAND_STYLES: Record<
  Band,
  {
    card: string;
    badge: string;
    label: string;
    accent: string;
  }
> = {
  none: {
    card: "border-white/10 bg-[#12121a]",
    badge: "border-white/10 bg-white/[0.08] text-[var(--lab-dim,#c8c9ce)]",
    label: "No data yet",
    accent: "text-[var(--lab-dim,#c8c9ce)]",
  },
  low: {
    card: "border-rose-300/25 bg-rose-400/10",
    badge: "border-rose-300/30 bg-rose-400/15 text-rose-100",
    label: "Needs work",
    accent: "text-rose-200",
  },
  mid: {
    card: "border-amber-300/25 bg-amber-400/10",
    badge: "border-amber-300/30 bg-amber-400/15 text-amber-100",
    label: "Developing",
    accent: "text-amber-100",
  },
  high: {
    card: "border-emerald-300/25 bg-emerald-400/10",
    badge: "border-emerald-300/30 bg-emerald-400/15 text-emerald-100",
    label: "Strong",
    accent: "text-emerald-100",
  },
  guru: {
    card: "topic-guru-card border-violet-300/30 bg-violet-400/10",
    badge: "border-violet-300/30 bg-violet-400/15 text-violet-100",
    label: "Guru",
    accent: "text-violet-100",
  },
};

export function TopicPracticeCard({
  contest,
  topic,
  bankCount,
  notes,
  learnCount,
  drillCount,
  stat,
}: {
  contest: string;
  topic: string;
  bankCount: number;
  notes?: string;
  learnCount: number;
  drillCount: number;
  gradientClass: string;
  stat?: TopicStat | null;
}) {
  const band = bandFromStat(stat ?? null);
  const styles = BAND_STYLES[band];
  const attempts = stat?.attempts ?? 0;
  const accuracy = stat?.accuracy ?? 0;
  const correct = stat?.correct ?? 0;
  const wrong = stat?.wrong ?? 0;
  const rank = stat?.rank;
  const trend = stat?.trend;
  const isGuru = band === "guru";
  const isFirst = rank === 1;

  return (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-2xl border p-4 sm:p-5",
        styles.card
      )}
    >
      {isGuru ? <GuruSparkleLayer /> : null}

      <div className="relative z-[1] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                styles.badge,
                isGuru && "topic-guru-badge"
              )}
            >
              {isGuru ? "✦ Guru" : styles.label}
            </span>
            {rank != null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                  isFirst
                    ? "border-amber-300/30 bg-amber-400/15 text-amber-100"
                    : "border-white/10 bg-white/[0.08] text-[var(--lab-dim,#c8c9ce)]"
                )}
              >
                {isFirst ? (
                  <span className="topic-trophy" aria-hidden>
                    🏆
                  </span>
                ) : null}
                Rank #{rank}
              </span>
            ) : attempts > 0 && attempts < 3 ? (
              <span className="rounded-full border border-white/10 bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-[var(--lab-dim,#c8c9ce)]">
                Need 3+ to rank
              </span>
            ) : null}
          </div>
          <h3 className="mt-1.5 text-base font-medium">{topic}</h3>
        </div>
        <span className="relative z-[1] shrink-0 rounded-full border border-white/10 bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-[var(--lab-dim,#c8c9ce)]">
          {bankCount} in bank
        </span>
      </div>

      {notes ? (
        <p className="relative z-[1] mt-1.5 line-clamp-2 text-xs text-[var(--lab-dim,#c8c9ce)]">
          {notes}
        </p>
      ) : null}

      {/* Stats */}
      <div className="relative z-[1] mt-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
        {attempts > 0 ? (
          <>
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
                  Your accuracy
                </p>
                <p
                  className={cn(
                    "text-2xl font-bold tabular-nums leading-tight",
                    accuracyTextClass(accuracy)
                  )}
                >
                  {accuracy}%
                </p>
              </div>
              <div className="text-right text-xs text-[var(--lab-dim,#c8c9ce)]">
                <p>
                  <span className="font-semibold text-emerald-200">
                    {correct}
                  </span>{" "}
                  correct
                </p>
                <p>
                  <span className="font-semibold text-rose-200">{wrong}</span>{" "}
                  missed
                </p>
                <p className="tabular-nums">{attempts} attempts</p>
              </div>
            </div>
            <MasteryBar accuracy={accuracy} className="mt-2.5" />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--lab-dim,#c8c9ce)]">
              <span>
                Recent:{" "}
                <span
                  className={cn(
                    "font-semibold",
                    accuracyTextClass(stat?.recentAccuracy ?? accuracy)
                  )}
                >
                  {stat?.recentAccuracy ?? accuracy}%
                </span>
              </span>
              {trend && trend !== "new" ? (
                <span className="font-semibold uppercase tracking-wide">
                  {trend === "up"
                    ? "↑ improving"
                    : trend === "down"
                      ? "↓ slipping"
                      : "→ steady"}
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <div className="py-1 text-center">
            <p className={cn("text-sm font-semibold", styles.accent)}>
              Not practiced yet
            </p>
            <p className="mt-0.5 text-xs text-[var(--lab-dim,#c8c9ce)]">
              Start Learn to build stats for this topic
            </p>
            <div className="mx-auto mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-0 rounded-full bg-white/20" />
            </div>
          </div>
        )}
      </div>

      <div className="relative z-[1] mt-auto flex flex-wrap gap-2 pt-3">
        <StartPracticeButton
          contest={contest}
          mode="LEARN"
          topic={topic}
          problemCount={learnCount}
          label={`Learn (${learnCount})`}
          className="lab-pill lab-pill-sm lab-pill-solid disabled:opacity-50"
        />
        <StartPracticeButton
          contest={contest}
          mode="DRILL"
          topic={topic}
          problemCount={drillCount}
          label={`Drill (${drillCount})`}
          className="lab-pill lab-pill-sm lab-pill-ghost"
        />
      </div>
    </div>
  );
}

/** Soft twinkling sparkles over the whole guru card */
function GuruSparkleLayer() {
  // Fixed positions so SSR/client match
  const sparks = [
    { left: "8%", top: "12%", delay: "0s", size: 3 },
    { left: "22%", top: "78%", delay: "0.4s", size: 2 },
    { left: "48%", top: "8%", delay: "0.8s", size: 4 },
    { left: "72%", top: "22%", delay: "0.2s", size: 2 },
    { left: "88%", top: "55%", delay: "1.1s", size: 3 },
    { left: "15%", top: "42%", delay: "0.6s", size: 2 },
    { left: "62%", top: "68%", delay: "1.4s", size: 3 },
    { left: "38%", top: "88%", delay: "0.3s", size: 2 },
    { left: "92%", top: "18%", delay: "0.9s", size: 3 },
    { left: "5%", top: "65%", delay: "1.2s", size: 2 },
    { left: "55%", top: "38%", delay: "0.5s", size: 4 },
    { left: "78%", top: "85%", delay: "1.6s", size: 2 },
  ];

  return (
    <div className="topic-guru-sparkle pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-2xl" aria-hidden>
      <div className="topic-guru-shimmer absolute inset-0" />
      {sparks.map((s, i) => (
        <span
          key={i}
          className="topic-guru-dot"
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            animationDelay: s.delay,
          }}
        />
      ))}
    </div>
  );
}
