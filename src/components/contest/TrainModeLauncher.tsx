"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  HeroActionButton,
  HeroActions,
  PageHero,
  type HeroPalette,
  type HeroStat,
} from "@/components/ui/PageHero";

type Mode = "LEARN" | "DRILL" | "SPEED";

const MODE_META: Record<
  Mode,
  {
    label: string;
    blurb: string;
    countMin: number;
    countMax: number;
  }
> = {
  LEARN: {
    label: "Learn",
    blurb: "Check answers · free wiki · AI tutor",
    countMin: 1,
    countMax: 20,
  },
  DRILL: {
    label: "Drill",
    blurb: "Focused reps · optional timer",
    countMin: 1,
    countMax: 40,
  },
  SPEED: {
    label: "Speed",
    blurb: "Paced set · timer auto-submits",
    countMin: 5,
    countMax: 40,
  },
};

const DIFF_LABELS: Record<number, string> = {
  1: "Easy",
  2: "Mild",
  3: "Medium",
  4: "Hard",
  5: "Brutal",
};

/**
 * Custom dual-thumb range — thumbs and fill share the same track geometry
 * (native stacked <input type="range"> misaligns thumbs vs gradient).
 */
function DualRangeSlider({
  min,
  max,
  low,
  high,
  onChange,
}: {
  min: number;
  max: number;
  low: number;
  high: number;
  onChange: (low: number, high: number) => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<"low" | "high" | null>(null);
  const valuesRef = useRef({ low, high, min, max });
  valuesRef.current = { low, high, min, max };

  const span = max - min || 1;
  const lowPct = ((low - min) / span) * 100;
  const highPct = ((high - min) / span) * 100;
  /** Thumb center along full control width (accounts for half-thumb inset) */
  const thumbLeft = (pct: number) =>
    `calc(${pct / 100} * (100% - var(--dual-thumb)) + var(--dual-thumb) / 2)`;

  const valueFromClientX = useCallback((clientX: number) => {
    const el = railRef.current;
    if (!el) return valuesRef.current.min;
    const rect = el.getBoundingClientRect();
    const t = rect.width <= 0 ? 0 : (clientX - rect.left) / rect.width;
    const clamped = Math.min(1, Math.max(0, t));
    const { min: mn, max: mx } = valuesRef.current;
    return Math.round(mn + clamped * (mx - mn));
  }, []);

  const applyDrag = useCallback(
    (clientX: number) => {
      const which = dragRef.current;
      if (!which) return;
      const v = valueFromClientX(clientX);
      const { low: lo, high: hi } = valuesRef.current;
      if (which === "low") onChange(Math.min(v, hi), hi);
      else onChange(lo, Math.max(v, lo));
    },
    [onChange, valueFromClientX]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      e.preventDefault();
      applyDrag(e.clientX);
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [applyDrag]);

  function startDrag(which: "low" | "high", e: ReactPointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = which;
    applyDrag(e.clientX);
  }

  /** Click/tap track: move nearest thumb */
  function onTrackPointerDown(e: ReactPointerEvent) {
    if ((e.target as HTMLElement).dataset.thumb) return;
    const v = valueFromClientX(e.clientX);
    const dLo = Math.abs(v - low);
    const dHi = Math.abs(v - high);
    if (dLo <= dHi) {
      dragRef.current = "low";
      onChange(Math.min(v, high), high);
    } else {
      dragRef.current = "high";
      onChange(low, Math.max(v, low));
    }
  }

  return (
    <div
      className="dual-range"
      onPointerDown={onTrackPointerDown}
      role="group"
      aria-label="Difficulty range"
    >
      <div className="dual-range-rail" ref={railRef} aria-hidden>
        <div
          className="dual-range-fill"
          style={{ left: `${lowPct}%`, width: `${Math.max(0, highPct - lowPct)}%` }}
        />
      </div>
      <button
        type="button"
        role="slider"
        data-thumb="low"
        className="dual-range-thumb"
        style={{ left: thumbLeft(lowPct) }}
        aria-label="Minimum difficulty"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={low}
        onPointerDown={(e) => startDrag("low", e)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(Math.max(min, low - 1), high);
          } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(Math.min(high, low + 1), high);
          }
        }}
      />
      <button
        type="button"
        role="slider"
        data-thumb="high"
        className="dual-range-thumb"
        style={{ left: thumbLeft(highPct) }}
        aria-label="Maximum difficulty"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={high}
        onPointerDown={(e) => startDrag("high", e)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(low, Math.max(low, high - 1));
          } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(low, Math.min(max, high + 1));
          }
        }}
      />
    </div>
  );
}

export type TrainLauncherPreset = {
  mode?: Mode;
  count?: number;
  minutes?: number;
  topics?: string[];
  diffMin?: number;
  diffMax?: number;
  /** Open dock immediately with these values (from progress focus plan) */
  open?: boolean;
};

export function TrainModeLauncher({
  contest,
  topics,
  topicCounts = {},
  defaultLearnCount = 5,
  defaultDrillCount = 10,
  defaultSpeedCount = 20,
  defaultSpeedMinutes = 8,
  fullTestLabel = "Full mock test",
  fullTestClassName,
  preset = null,
  // hero
  badge,
  title,
  titleAccent,
  description,
  stats,
  palette,
}: {
  contest: string;
  topics: string[];
  topicCounts?: Record<string, number>;
  defaultLearnCount?: number;
  defaultDrillCount?: number;
  defaultSpeedCount?: number;
  defaultSpeedMinutes?: number;
  fullTestLabel?: string;
  fullTestClassName?: string;
  preset?: TrainLauncherPreset | null;
  badge: string;
  title: string;
  titleAccent?: string;
  description?: ReactNode;
  stats?: HeroStat[];
  palette?: HeroPalette | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode | null>(null);
  const [shown, setShown] = useState<Mode | null>(null);
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const measureRef = useRef<HTMLDivElement>(null);

  const [count, setCount] = useState(defaultLearnCount);
  const [minutes, setMinutes] = useState(defaultSpeedMinutes);
  const [timedDrill, setTimedDrill] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [diffMin, setDiffMin] = useState(1);
  const [diffMax, setDiffMax] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startingFull, setStartingFull] = useState(false);
  const [focusLoading, setFocusLoading] = useState(false);
  const presetApplied = useRef(false);

  // Apply URL / progress preset once
  useEffect(() => {
    if (!preset || presetApplied.current) return;
    presetApplied.current = true;
    const m = preset.mode;
    if (preset.count != null) setCount(preset.count);
    if (preset.minutes != null) {
      setMinutes(Math.max(0, preset.minutes));
      if (preset.minutes > 0 && m === "DRILL") setTimedDrill(true);
    }
    if (preset.topics?.length) {
      setSelectedTopics(preset.topics.filter((t) => topics.includes(t)));
    }
    if (preset.diffMin != null) setDiffMin(preset.diffMin);
    if (preset.diffMax != null) setDiffMax(preset.diffMax);
    if (preset.open && m && ["LEARN", "DRILL", "SPEED"].includes(m)) {
      setMode(m);
    }
  }, [preset, topics]);

  useEffect(() => {
    if (!mode) {
      setOpen(false);
      setHeight(0);
      const t = window.setTimeout(() => setShown(null), 420);
      return () => window.clearTimeout(t);
    }
    setShown(mode);
    const id = window.requestAnimationFrame(() => setOpen(true));
    return () => window.cancelAnimationFrame(id);
  }, [mode]);

  useEffect(() => {
    if (!shown || !open) return;
    const el = measureRef.current;
    if (!el) return;
    const apply = () => {
      const next = el.scrollHeight;
      setHeight((prev) => (Math.abs(prev - next) < 1 ? prev : next));
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    shown,
    open,
    count,
    minutes,
    timedDrill,
    selectedTopics,
    diffMin,
    diffMax,
    error,
    focusLoading,
  ]);

  function toggleMode(m: Mode) {
    if (mode === m) {
      setMode(null);
      return;
    }
    setCount(
      m === "LEARN"
        ? defaultLearnCount
        : m === "DRILL"
          ? defaultDrillCount
          : defaultSpeedCount
    );
    setMinutes(m === "SPEED" ? defaultSpeedMinutes : 10);
    setTimedDrill(false);
    setDiffMin(1);
    setDiffMax(5);
    setError(null);
    setMode(m);
  }

  function toggleTopic(t: string) {
    setSelectedTopics((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  }

  /** Reset sliders to mode defaults (all topics, full difficulty, default count/time). */
  function applyDefaults() {
    const m = shown || mode;
    if (!m) return;
    setCount(
      m === "LEARN"
        ? defaultLearnCount
        : m === "DRILL"
          ? defaultDrillCount
          : defaultSpeedCount
    );
    setMinutes(m === "SPEED" ? defaultSpeedMinutes : 10);
    setTimedDrill(false);
    setSelectedTopics([]);
    setDiffMin(1);
    setDiffMax(5);
    setError(null);
  }

  /**
   * Prefill from performance focus plan.
   * If `keepMode`, stay on the open setup mode and only adopt count/time/topics/diff
   * when the plan's mode matches; otherwise switch to the recommended mode.
   */
  async function applyFocusPlan(keepMode = true) {
    setFocusLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/students/me/recommend?contest=${encodeURIComponent(contest)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load focus plan");
      const rec = data.recommendation as {
        mode: Mode;
        problemCount: number;
        timeLimitSec: number | null;
        topics: string[];
        difficultyMin: number;
        difficultyMax: number;
      };
      const current = shown || mode;
      const m =
        keepMode && current
          ? current
          : rec.mode && ["LEARN", "DRILL", "SPEED"].includes(rec.mode)
            ? rec.mode
            : current || "LEARN";

      setCount(rec.problemCount);
      const mins =
        rec.timeLimitSec != null && rec.timeLimitSec > 0
          ? Math.max(1, Math.round(rec.timeLimitSec / 60))
          : 0;
      if (m === "SPEED") {
        setMinutes(mins || defaultSpeedMinutes);
        setTimedDrill(false);
      } else if (m === "DRILL") {
        if (mins > 0) {
          setMinutes(mins);
          setTimedDrill(true);
        } else {
          setMinutes(10);
          setTimedDrill(false);
        }
      } else {
        setMinutes(10);
        setTimedDrill(false);
      }
      setSelectedTopics(
        (rec.topics || []).filter((t: string) => topics.includes(t))
      );
      setDiffMin(rec.difficultyMin ?? 1);
      setDiffMax(rec.difficultyMax ?? 5);
      if (!keepMode || !current) setMode(m);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Focus plan failed");
    } finally {
      setFocusLoading(false);
    }
  }

  const bankForSelection = useMemo(() => {
    if (!selectedTopics.length) {
      return topics.reduce((s, t) => s + (topicCounts[t] || 0), 0);
    }
    return selectedTopics.reduce((s, t) => s + (topicCounts[t] || 0), 0);
  }, [selectedTopics, topics, topicCounts]);

  const effectiveTimeSec = useMemo(() => {
    if (!shown) return null;
    if (shown === "LEARN") return null;
    if (shown === "DRILL") return timedDrill ? minutes * 60 : null;
    return minutes * 60;
  }, [shown, timedDrill, minutes]);

  async function startConfigured() {
    if (!shown) return;
    setLoading(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        contest,
        mode: shown,
        problemCount: count,
        topics: selectedTopics.length ? selectedTopics : undefined,
        difficultyMin: diffMin > 1 ? diffMin : undefined,
        difficultyMax: diffMax < 5 ? diffMax : undefined,
      };
      if (shown === "SPEED") {
        body.timeLimitSec = minutes * 60;
      } else if (shown === "DRILL") {
        body.timeLimitSec = timedDrill ? minutes * 60 : null;
      } else {
        body.timeLimitSec = null;
      }

      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start");
      router.push(data.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start");
      setLoading(false);
    }
  }

  async function startFullTest() {
    setStartingFull(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contest, mode: "CONTEST" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start");
      router.push(data.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start");
      setStartingFull(false);
    }
  }

  const meta = shown ? MODE_META[shown] : null;

  const modeButtons = (
    <HeroActions className="sm:w-[13rem]">
      {(["LEARN", "DRILL", "SPEED"] as Mode[]).map((m) => {
        const active = mode === m;
        return (
          <HeroActionButton
            key={m}
            active={active}
            icon={active ? "▾" : "→"}
            onClick={() => toggleMode(m)}
            aria-expanded={active}
          >
            <span className="flex min-w-0 flex-1 items-center justify-between gap-1">
              <span>
                {MODE_META[m].label}
                <span className="ml-1 font-normal text-white/55">· Setup</span>
              </span>
            </span>
          </HeroActionButton>
        );
      })}
      <HeroActionButton
        icon="▶"
        onClick={() => void startFullTest()}
        disabled={startingFull}
        className={fullTestClassName}
      >
        {startingFull ? "Starting…" : fullTestLabel}
      </HeroActionButton>
    </HeroActions>
  );

  return (
    <PageHero
      accent="contest"
      palette={palette}
      badge={badge}
      title={title}
      titleAccent={titleAccent}
      description={description}
      stats={stats}
      actions={modeButtons}
    >
      <div
        className="overflow-hidden transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[height]"
        style={{ height: open ? height : 0 }}
        aria-hidden={!open}
      >
        <div
          ref={measureRef}
          className="will-change-transform"
          style={{
            transform: open ? "translateY(0)" : "translateY(-100%)",
            transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {shown && meta ? (
            <div className="studio-well !p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--lab-faint,#9a9ba3)]">
                    {meta.label} setup
                  </p>
                  <p className="text-sm text-[var(--lab-dim,#c8c9ce)]">{meta.blurb}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void applyFocusPlan(true)}
                    disabled={focusLoading}
                    className="lab-pill lab-pill-sm lab-pill-solid disabled:opacity-50"
                    title="Prefill from your performance focus plan"
                  >
                    {focusLoading ? "Loading…" : "Focus plan"}
                  </button>
                  <button
                    type="button"
                    onClick={applyDefaults}
                    className="lab-pill lab-pill-sm lab-pill-ghost"
                    title="Reset to default count, time, difficulty, and all topics"
                  >
                    Defaults
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode(null)}
                    className="lab-pill lab-pill-sm lab-pill-ghost"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="grid gap-3.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Questions */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <label className="text-sm font-bold text-slate-800">
                      Questions
                    </label>
                    <span className="tabular-nums text-base font-medium">
                      {count}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={meta.countMin}
                    max={meta.countMax}
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="mode-slider w-full"
                  />
                  <p className="mt-2 text-sm text-slate-500">
                    Bank: ~{Math.min(count, bankForSelection || count)} of{" "}
                    {bankForSelection || "?"} available
                    {selectedTopics.length ? " in selection" : " (all topics)"}
                  </p>
                </div>

                {/* Timer */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <label className="text-sm font-bold text-slate-800">
                      Time limit
                    </label>
                    <span className="tabular-nums text-base font-medium">
                      {shown === "LEARN"
                        ? "None"
                        : shown === "DRILL" && !timedDrill
                          ? "Off"
                          : `${minutes} min`}
                    </span>
                  </div>
                  {shown === "LEARN" ? (
                    <p className="text-sm leading-relaxed text-slate-500">
                      Learn is untimed so you can use the wiki and tutor.
                    </p>
                  ) : (
                    <>
                      {shown === "DRILL" ? (
                        <label className="mb-2.5 flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={timedDrill}
                            onChange={(e) => setTimedDrill(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                          Enable timer (auto-submit)
                        </label>
                      ) : null}
                      {(shown === "SPEED" || timedDrill) && (
                        <>
                          <input
                            type="range"
                            min={1}
                            max={shown === "SPEED" ? 30 : 45}
                            value={minutes}
                            onChange={(e) => setMinutes(Number(e.target.value))}
                            className="mode-slider w-full"
                          />
                          <p className="mt-2 text-sm text-slate-500">
                            Auto-submits when the timer hits zero.
                          </p>
                        </>
                      )}
                      {shown === "DRILL" && !timedDrill ? (
                        <p className="text-sm text-slate-500">
                          Untimed by default — enable a timer for pacing.
                        </p>
                      ) : null}
                    </>
                  )}
                </div>

                {/* Difficulty — one dual-thumb range slider */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 sm:col-span-2 lg:col-span-1">
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <label className="text-sm font-bold text-slate-800">
                      Difficulty
                    </label>
                    <span className="tabular-nums text-base font-medium">
                      {diffMin === diffMax
                        ? DIFF_LABELS[diffMin]
                        : `${DIFF_LABELS[diffMin]}–${DIFF_LABELS[diffMax]}`}
                      <span className="ml-1 text-sm font-medium text-[var(--lab-dim,#c8c9ce)]">
                        ({diffMin}–{diffMax})
                      </span>
                    </span>
                  </div>
                  <DualRangeSlider
                    min={1}
                    max={5}
                    low={diffMin}
                    high={diffMax}
                    onChange={(lo, hi) => {
                      setDiffMin(lo);
                      setDiffMax(hi);
                    }}
                  />
                  <div className="mt-2 flex justify-between text-xs font-medium text-slate-400">
                    <span>Easiest</span>
                    <span>Hardest</span>
                  </div>
                </div>

                {/* Topics */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 sm:col-span-2 lg:col-span-3">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-bold text-slate-800">
                      Topics
                      <span className="ml-1.5 font-medium text-slate-500">
                        {selectedTopics.length
                          ? `${selectedTopics.length} selected`
                          : "All topics"}
                      </span>
                    </label>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTopics([...topics])}
                        className="text-sm font-medium underline decoration-white/25 underline-offset-2"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTopics([])}
                        className="btn-live text-sm font-semibold text-slate-500 hover:underline"
                      >
                        Clear (= all)
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {topics.map((t) => {
                      const on = selectedTopics.includes(t);
                      const n = topicCounts[t] || 0;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTopic(t)}
                          className={`btn-live rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                            on
                              ? "border-white/40 bg-white text-[#0a0a0c]"
                              : "border-white/10 bg-white/[0.04] text-[var(--lab-dim,#c8c9ce)] hover:bg-white/10"
                          }`}
                        >
                          {t}
                          <span
                            className={`ml-1.5 tabular-nums ${
                              on ? "text-[#0a0a0c]/70" : "text-[var(--lab-faint,#9a9ba3)]"
                            }`}
                          >
                            {n}
                          </span>
                        </button>
                      );
                    })}
                    {!topics.length ? (
                      <p className="text-sm text-slate-500">
                        No topics enabled for this contest.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 px-4 py-3.5">
                <p className="text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">{count} Q</span>
                  {effectiveTimeSec
                    ? ` · ${Math.round(effectiveTimeSec / 60)} min`
                    : " · untimed"}
                  {selectedTopics.length
                    ? ` · ${selectedTopics.length} topic${selectedTopics.length === 1 ? "" : "s"}`
                    : " · all topics"}
                  {diffMin > 1 || diffMax < 5
                    ? ` · ${DIFF_LABELS[diffMin]}–${DIFF_LABELS[diffMax]}`
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setMode(null)}
                    className="lab-pill lab-pill-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={loading || bankForSelection === 0}
                    onClick={() => void startConfigured()}
                    className="lab-pill lab-pill-solid disabled:opacity-50"
                  >
                    {loading ? "Starting…" : `Start ${meta.label}`}
                  </button>
                </div>
              </div>
              {error ? (
                <p className="border-t border-rose-300/20 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-100">
                  {error}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </PageHero>
  );
}
