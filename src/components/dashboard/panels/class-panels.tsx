"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { DashCard } from "@/components/ui/Card";
import {
  useClassBoard,
  type ContestFilter,
  type RankSort,
} from "@/components/dashboard/ClassBoardProvider";
import type { TopicSlice } from "@/lib/class-performance";
import { CONTEST_LIST, type ContestMeta } from "@/lib/contests";
import type { ContestType } from "@prisma/client";
import {
  contestLabel,
  formatPracticeTime,
} from "@/lib/performance-format";

const SORT_LABELS: { id: RankSort; label: string }[] = [
  { id: "accuracy", label: "Accuracy" },
  { id: "readiness", label: "Readiness" },
  { id: "effort", label: "Time spent" },
  { id: "answers", label: "Answers" },
  { id: "sessions", label: "Sessions" },
  { id: "xp", label: "XP" },
  { id: "struggles", label: "Needs help" },
  { id: "recent", label: "Last active" },
];

function topicLine(t: TopicSlice): string {
  const short =
    CONTEST_LIST.find((c) => c.id === t.contest)?.shortName || t.contest;
  return `${short} · ${t.topic}`;
}

function heatFill(
  accuracy: number | null,
  practiced: boolean,
  signed: boolean
): string {
  if (practiced && accuracy != null) {
    if (accuracy < 50) return "bg-rose-400";
    if (accuracy < 75) return "bg-amber-300";
    if (accuracy < 90) return "bg-emerald-400";
    return "bg-emerald-600";
  }
  return "bg-slate-100 ring-1 ring-inset ring-slate-200/80";
}

function heatBar(
  accuracy: number | null,
  practiced: boolean,
  signed: boolean
): string {
  if (practiced && accuracy != null) {
    if (accuracy < 50) return "bg-rose-400";
    if (accuracy < 75) return "bg-amber-400";
    if (accuracy < 90) return "bg-emerald-400";
    return "bg-emerald-600";
  }
  if (!signed) return "bg-slate-400";
  return "bg-slate-300";
}

function masteryWord(
  accuracy: number | null,
  practiced: boolean,
  signed: boolean
): string {
  if (practiced && accuracy != null) {
    if (accuracy < 50) return "Struggling";
    if (accuracy < 75) return "Mixed";
    if (accuracy < 90) return "Solid";
    return "Strong";
  }
  if (!signed) return "Not signed up";
  return "No practice";
}

function heatLabel(
  accuracy: number | null,
  practiced: boolean,
  signed: boolean
): string {
  if (practiced && accuracy != null) {
    return `${accuracy}% · ${masteryWord(accuracy, true, true).toLowerCase()}`;
  }
  return signed ? "no practice" : "not signed up";
}

const TOPIC_SHORT: Record<string, string> = {
  Arithmetic: "Arith",
  "Fractions & Decimals": "Frac",
  Percents: "%",
  "Exponents & Roots": "Exp",
  "Algebra shortcuts": "Alg",
  "Geometry shortcuts": "Geo",
  Sequences: "Seq",
  "Number theory": "NT",
  Numerical: "Num",
  Stated: "Stated",
  Geometry: "Geo",
  "Algebra I": "Alg I",
  "Algebra II": "Alg II",
  "Pre-calculus": "Precalc",
  Calculus: "Calc",
  Statistics: "Stats",
  "Director's choice": "DC",
};

function shortTopic(topic: string): string {
  return TOPIC_SHORT[topic] || topic;
}

function scatterFill(accuracy: number): string {
  if (accuracy < 50) return "#f43f5e";
  if (accuracy < 75) return "#f59e0b";
  if (accuracy < 90) return "#10b981";
  return "#8b5cf6";
}

function contestsForHeat(
  filter: "ALL" | ContestType,
  hosted: ContestType[]
): ContestMeta[] {
  const pool = hosted.length
    ? CONTEST_LIST.filter((c) => hosted.includes(c.id))
    : CONTEST_LIST;
  if (filter === "ALL") return pool;
  return pool.filter((c) => c.id === filter);
}

export function ClassContestFilterBar({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { contest, setContest, hosted } = useClassBoard();
  const pool = hosted.length
    ? CONTEST_LIST.filter((c) => hosted.includes(c.id))
    : CONTEST_LIST;
  if (pool.length <= 1) return null;
  const filters: [string, string][] = [
    ["ALL", compact ? "All" : "All contests"],
    ...pool.map((c) => [c.id, compact ? c.shortName : c.name] as [string, string]),
  ];
  return (
    <div className="ui-seg" role="group" aria-label="Contest">
      {filters.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => setContest(id as ContestFilter)}
          className={`ui-btn ${contest === id ? "ui-btn-on" : ""}`}
          aria-pressed={contest === id}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

type MasteryTip = {
  studentId: string;
  name: string;
  contestName: string;
  topic: string;
  practiced: boolean;
  signed: boolean;
  accuracy: number | null;
  attempts: number;
  rect: DOMRect;
};

const POP_W = 216;
const POP_H = 148;
const POP_GAP = 8;

export function ClassTopicHeatmapPanel() {
  const { contest, ranked, selectedId, setSelectedId, hosted } = useClassBoard();
  const groups = useMemo(
    () => contestsForHeat(contest, hosted),
    [contest, hosted]
  );
  const heatLookup = useMemo(() => {
    const m = new Map<string, { accuracy: number; attempts: number }>();
    for (const s of ranked) {
      for (const t of s.topicMap || []) {
        m.set(`${s.id}|${t.contest}|${t.topic}`, {
          accuracy: t.accuracy,
          attempts: t.attempts,
        });
      }
    }
    return m;
  }, [ranked]);

  const [tip, setTip] = useState<MasteryTip | null>(null);
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const armedRef = useRef(false);
  const openRef = useRef(false);
  const enterTimer = useRef<number>(0);
  const leaveTimer = useRef<number>(0);
  const disarmTimer = useRef<number>(0);

  const hideTip = useCallback(() => {
    window.clearTimeout(enterTimer.current);
    openRef.current = false;
    setOpen(false);
    setInstant(false);
    setTip(null);
    window.clearTimeout(disarmTimer.current);
    disarmTimer.current = window.setTimeout(() => {
      armedRef.current = false;
    }, 360);
  }, []);

  const showTip = useCallback((next: MasteryTip) => {
    window.clearTimeout(disarmTimer.current);
    armedRef.current = true;
    setTip(next);
    if (openRef.current) {
      setInstant(true);
      setOpen(true);
      return;
    }
    setInstant(false);
    setOpen(false);
    window.requestAnimationFrame(() => {
      openRef.current = true;
      setOpen(true);
    });
  }, []);

  const onCellEnter = useCallback(
    (el: HTMLElement, next: Omit<MasteryTip, "rect">) => {
      window.clearTimeout(leaveTimer.current);
      window.clearTimeout(disarmTimer.current);
      const payload = { ...next, rect: el.getBoundingClientRect() };
      const fire = () => showTip(payload);
      if (armedRef.current) {
        fire();
        return;
      }
      window.clearTimeout(enterTimer.current);
      enterTimer.current = window.setTimeout(fire, 70);
    },
    [showTip]
  );

  const onCellLeave = useCallback(() => {
    window.clearTimeout(enterTimer.current);
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(hideTip, 40);
  }, [hideTip]);

  useEffect(() => {
    const onScroll = () => hideTip();
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.clearTimeout(enterTimer.current);
      window.clearTimeout(leaveTimer.current);
      window.clearTimeout(disarmTimer.current);
    };
  }, [hideTip]);

  return (
    <DashCard className="overflow-visible">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 className="text-lg font-bold text-slate-900">Mastery map</h2>
          <LegendChips />
        </div>

        {!ranked.length ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No students to map yet.
          </p>
        ) : (
          <div className="relative">
            <div className="overflow-x-auto py-2">
              <table className="border-separate border-spacing-x-0.5 border-spacing-y-1 text-left">
                <caption className="sr-only">
                  Student accuracy by contest topic.
                </caption>
                <thead>
                  {contest === "ALL" ? (
                    <tr>
                      <th className="sticky left-0 z-20 bg-white pr-3" />
                      {groups.map((g, i) => (
                        <th
                          key={g.id}
                          colSpan={g.topics.length}
                          className={`px-1 pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                            i > 0 ? "pl-3" : ""
                          }`}
                        >
                          {g.shortName}
                        </th>
                      ))}
                    </tr>
                  ) : null}
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-20 bg-white pr-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      Student
                    </th>
                    {groups.flatMap((g, gi) =>
                      g.topics.map((topic, ti) => (
                        <th
                          key={`${g.id}|${topic}`}
                          scope="col"
                          title={`${g.name} · ${topic}`}
                          className={`w-8 px-0.5 pb-1 text-center align-bottom ${
                            gi > 0 && ti === 0 ? "pl-3" : ""
                          }`}
                        >
                          <span className="block text-[10px] font-semibold leading-tight text-slate-600">
                            {shortTopic(topic)}
                          </span>
                        </th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody key={contest}>
                  {ranked.map((s, i) => {
                    const active = selectedId === s.id;
                    return (
                      <tr
                        key={s.id}
                        className="mastery-row group cursor-pointer"
                        style={{ ["--i" as string]: Math.min(i, 8) }}
                        onClick={() =>
                          setSelectedId(selectedId === s.id ? null : s.id)
                        }
                      >
                        <th
                          scope="row"
                          className="sticky left-0 z-10 max-w-[9.5rem] bg-white pr-3 group-hover:bg-slate-50"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(selectedId === s.id ? null : s.id);
                            }}
                            className={`mastery-name w-full truncate rounded-md px-2 py-1.5 text-left text-xs font-semibold ${
                              active
                                ? "bg-zinc-950 text-white"
                                : "text-slate-800 hover:bg-slate-100"
                            }`}
                            aria-pressed={active}
                            aria-label={`${s.name}. ${
                              s.answers
                                ? `${s.accuracy}% overall`
                                : "No graded practice"
                            }. ${active ? "Selected." : "Select to inspect."}`}
                          >
                            {s.name}
                          </button>
                        </th>
                        {groups.flatMap((g, gi) =>
                          g.topics.map((topic, ti) => {
                            const cell = heatLookup.get(
                              `${s.id}|${g.id}|${topic}`
                            );
                            const practiced = cell != null;
                            const signed = s.signedContests.includes(g.id);
                            const acc = cell?.accuracy ?? null;
                            const tipBase = {
                              studentId: s.id,
                              name: s.name,
                              contestName: g.name,
                              topic,
                              practiced,
                              signed,
                              accuracy: acc,
                              attempts: cell?.attempts ?? 0,
                            };
                            return (
                              <td
                                key={`${g.id}|${topic}`}
                                className={`relative overflow-visible ${
                                  gi > 0 && ti === 0 ? "pl-3" : ""
                                }`}
                              >
                                <button
                                  type="button"
                                  className={`mastery-cell ${
                                    active ? "z-20" : ""
                                  }`}
                                  aria-label={`${s.name}, ${topic}, ${heatLabel(
                                    acc,
                                    practiced,
                                    signed
                                  )}`}
                                  onMouseEnter={(e) =>
                                    onCellEnter(e.currentTarget, tipBase)
                                  }
                                  onFocus={(e) => {
                                    armedRef.current = true;
                                    showTip({
                                      ...tipBase,
                                      rect: e.currentTarget.getBoundingClientRect(),
                                    });
                                  }}
                                  onMouseLeave={onCellLeave}
                                  onBlur={onCellLeave}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedId(
                                      selectedId === s.id ? null : s.id
                                    );
                                  }}
                                >
                                  {signed || practiced ? (
                                    <span
                                      className={`mastery-swatch ${heatFill(
                                        acc,
                                        practiced,
                                        signed
                                      )} ${active ? "mastery-swatch-on" : ""}`}
                                    />
                                  ) : null}
                                </button>
                              </td>
                            );
                          })
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <MasteryPop tip={tip} open={open} instant={instant} />
          </div>
        )}
    </DashCard>
  );
}

function MasteryPop({
  tip,
  open,
  instant,
}: {
  tip: MasteryTip | null;
  open: boolean;
  instant: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !tip) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cx = tip.rect.left + tip.rect.width / 2;
  let left = cx - POP_W / 2;
  left = Math.max(8, Math.min(left, vw - POP_W - 8));
  const aboveTop = tip.rect.top - POP_H - POP_GAP;
  const place: "above" | "below" =
    aboveTop >= 8 ? "above" : "below";
  const top =
    place === "above"
      ? aboveTop
      : Math.min(tip.rect.bottom + POP_GAP, vh - POP_H - 8);
  const word = masteryWord(tip.accuracy, tip.practiced, tip.signed);
  const correct =
    tip.practiced && tip.accuracy != null
      ? Math.round((tip.accuracy / 100) * tip.attempts)
      : 0;

  return createPortal(
    <div
      className="mastery-pop"
      data-open={open ? "true" : "false"}
      data-instant={instant ? "true" : "false"}
      data-place={place}
      style={{
        top,
        left,
      }}
      role="tooltip"
    >
      <div
        className={`mastery-pop-bar ${heatBar(
          tip.accuracy,
          tip.practiced,
          tip.signed
        )}`}
      />
      <div className="p-3">
        <p className="truncate text-sm font-semibold leading-tight text-slate-900">
          {tip.name}
        </p>
        <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">
          {tip.contestName}
        </p>
        <p className="text-xs font-medium leading-snug text-slate-700">
          {tip.topic}
        </p>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="text-[1.65rem] font-bold leading-none tabular-nums text-slate-900">
            {tip.practiced && tip.accuracy != null ? `${tip.accuracy}%` : "—"}
          </p>
          <p
            className={`pb-0.5 text-xs font-semibold ${
              tip.practiced
                ? (tip.accuracy ?? 0) < 50
                  ? "text-rose-600"
                  : (tip.accuracy ?? 0) < 75
                    ? "text-amber-700"
                    : "text-emerald-700"
                : tip.signed
                  ? "text-slate-500"
                  : "text-slate-600"
            }`}
          >
            {word}
          </p>
        </div>
        <p className="mt-1.5 text-[11px] tabular-nums text-slate-500">
          {tip.practiced
            ? `${tip.attempts} attempt${tip.attempts === 1 ? "" : "s"} · ${correct} correct`
            : tip.signed
              ? "0 attempts"
              : "Not on this event"}
        </p>
      </div>
    </div>,
    document.body
  );
}

export function ClassEffortScatterPanel() {
  const { ranked, selectedId, setSelectedId } = useClassBoard();

  const scatterData = useMemo(() => {
    return ranked
      .filter((s) => s.answers > 0 || s.practiceSec > 0)
      .map((s) => ({
        id: s.id,
        name: s.name,
        x: Math.round(s.practiceSec / 60),
        y: s.accuracy,
        z: Math.max(40, s.answers * 8),
        answers: s.answers,
        sessions: s.sessions,
        selected: s.id === selectedId,
      }));
  }, [ranked, selectedId]);

  return (
    <DashCard>
        <div className="mb-3">
          <h2 className="text-lg font-bold text-slate-900">
            Effort vs skill
          </h2>
          <p className="text-xs text-slate-500">
            X = practice minutes, Y = accuracy. Bubble size ≈ answers.
          </p>
        </div>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 8, right: 12, bottom: 12, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                type="number"
                dataKey="x"
                name="Minutes"
                unit="m"
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <YAxis
                type="number"
                dataKey="y"
                name="Accuracy"
                unit="%"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <ZAxis type="number" dataKey="z" range={[40, 280]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.[0]) return null;
                  const p = payload[0].payload as (typeof scatterData)[0];
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                      <p className="font-bold text-slate-900">{p.name}</p>
                      <p className="text-slate-600">
                        {p.y}% accuracy · {p.x}m · {p.answers} answers ·{" "}
                        {p.sessions} sessions
                      </p>
                    </div>
                  );
                }}
              />
              <Scatter
                data={scatterData}
                onClick={(state) => {
                  const pick =
                    (state as { id?: string })?.id ||
                    (state as { payload?: { id?: string } })?.payload?.id;
                  if (pick) setSelectedId(pick);
                }}
              >
                {scatterData.map((d) => (
                  <Cell
                    key={d.id}
                    fill={scatterFill(d.y)}
                    stroke={d.selected ? "#312e81" : "transparent"}
                    strokeWidth={d.selected ? 2 : 0}
                    className="cursor-pointer"
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        {!scatterData.length && (
          <p className="py-6 text-center text-sm text-slate-500">
            No practice sessions with graded answers yet.
          </p>
        )}
    </DashCard>
  );
}

export function ClassWeakSpotsPanel() {
  const { data, contest } = useClassBoard();

  const topicBarData = useMemo(() => {
    let topics = data.topics;
    if (contest !== "ALL") {
      topics = topics.filter((t) => t.contest === contest);
    }
    return [...topics]
      .sort((a, b) => a.avgAccuracy - b.avgAccuracy)
      .slice(0, 10)
      .map((t) => ({
        name: t.topic,
        full: `${contestLabel(t.contest)} · ${t.topic}`,
        accuracy: t.avgAccuracy,
        attempts: t.totalAttempts,
        struggling: t.strugglingCount,
        strong: t.strongCount,
      }));
  }, [data.topics, contest]);

  return (
    <DashCard>
        <div className="mb-3">
          <h2 className="text-lg font-bold text-slate-900">
            Class weak spots
          </h2>
          <p className="text-xs text-slate-500">
            Lowest average accuracy first — where the room needs coaching.
          </p>
        </div>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topicBarData}
              layout="vertical"
              margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#64748b" }}
                unit="%"
              />
              <YAxis
                type="category"
                dataKey="name"
                width={140}
                tick={{ fontSize: 11, fill: "#334155" }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.[0]) return null;
                  const p = payload[0].payload as (typeof topicBarData)[0];
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                      <p className="font-bold text-slate-900">{p.full}</p>
                      <p className="text-slate-600">
                        {p.accuracy}% avg · {p.attempts} attempts ·{" "}
                        {p.struggling} struggling · {p.strong} strong
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} maxBarSize={22}>
                {topicBarData.map((t, i) => (
                  <Cell key={i} fill={scatterFill(t.accuracy)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {!topicBarData.length && (
          <p className="py-6 text-center text-sm text-slate-500">
            No class topic data yet.
          </p>
        )}
    </DashCard>
  );
}

export function ClassStudentInspectorPanel() {
  const { selected, setSelectedId } = useClassBoard();
  if (!selected) {
    return (
      <DashCard className="dash-card--empty">
        Select a student on the map, chart, or ranking to inspect strengths
        and struggles.
      </DashCard>
    );
  }

  return (
    <DashCard>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Selected student
            </p>
            <h3 className="text-lg font-bold text-slate-900">
              {selected.name}
            </h3>
            <p className="text-xs text-slate-500">{selected.username}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/instructor/students/${selected.id}`}
              className="ui-btn ui-btn-primary no-underline"
            >
              Full profile →
            </Link>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="ui-btn"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <StatChip label="Accuracy" value={`${selected.accuracy}%`} />
          <StatChip label="Answers" value={String(selected.answers)} />
          <StatChip label="Sessions" value={String(selected.sessions)} />
          <StatChip
            label="Time"
            value={formatPracticeTime(selected.practiceSec)}
          />
          <StatChip label="XP" value={String(selected.xp)} />
          <StatChip label="Level" value={String(selected.level)} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <TopicList
            title="Strong with"
            empty="Not enough samples yet"
            items={selected.strengths}
            tone="strong"
          />
          <TopicList
            title="Struggling with"
            empty="No clear struggles yet"
            items={selected.struggles}
            tone="weak"
          />
        </div>
    </DashCard>
  );
}

export function ClassRankingPanel() {
  const {
    ranked,
    sort,
    setSort,
    query,
    setQuery,
    selectedId,
    setSelectedId,
  } = useClassBoard();

  return (
    <DashCard tight>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">Class ranking</h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {ranked.length}
          </span>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by name…"
          className="mb-2 w-full rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:bg-white focus:shadow-[0_0_0_1px_#18181b]"
        />

        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Sort by
        </p>
        <div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Sort by">
          {SORT_LABELS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSort(s.id)}
              className={`ui-btn ${sort === s.id ? "ui-btn-on" : ""}`}
              aria-pressed={sort === s.id}
            >
              {s.label}
            </button>
          ))}
        </div>

        <ul className="no-scrollbar max-h-[min(70vh,36rem)] space-y-1.5 overflow-y-auto pr-0.5">
          {ranked.map((s, i) => {
            const active = selectedId === s.id;
            const rank = i + 1;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedId(selectedId === s.id ? null : s.id)
                  }
                  className={`w-full rounded-lg px-2.5 py-2 text-left transition-[background-color] duration-150 ease ${
                    active
                      ? "bg-zinc-50"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums ${
                        rank === 1
                          ? "bg-amber-400 text-amber-950"
                          : rank === 2
                            ? "bg-slate-300 text-slate-800"
                            : rank === 3
                              ? "bg-orange-300 text-orange-950"
                              : "bg-white text-slate-500 ring-1 ring-slate-200"
                      }`}
                    >
                      {rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {s.name}
                        </p>
                        <span
                          className={`shrink-0 text-xs font-bold tabular-nums ${
                            s.answers
                              ? s.accuracy >= 75
                                ? "text-emerald-600"
                                : s.accuracy >= 50
                                  ? "text-amber-600"
                                  : "text-rose-600"
                              : "text-slate-400"
                          }`}
                        >
                          {s.answers ? `${s.accuracy}%` : "—"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {s.answers} ans · {s.sessions} sess ·{" "}
                        {formatPracticeTime(s.practiceSec)}
                        {sort === "xp" ? ` · ${s.xp} XP` : ""}
                      </p>
                      {s.struggles[0] && (
                        <p className="mt-1 truncate text-[10px] text-rose-600">
                          Needs: {topicLine(s.struggles[0])} (
                          {s.struggles[0].accuracy}%)
                        </p>
                      )}
                      {s.strengths[0] && sort !== "struggles" && (
                        <p className="truncate text-[10px] text-emerald-700">
                          Strong: {topicLine(s.strengths[0])} (
                          {s.strengths[0].accuracy}%)
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
          {!ranked.length && (
            <li className="py-6 text-center text-xs text-slate-500">
              No students match this filter.
            </li>
          )}
        </ul>
    </DashCard>
  );
}

function LegendChips() {
  return (
    <ul className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-600">
      <li className="flex items-center gap-1">
        <span className="h-3 w-3 rounded-sm bg-slate-100 ring-1 ring-inset ring-slate-200" />
        None
      </li>
      <li className="flex items-center gap-1">
        <span className="h-3 w-3 rounded-sm bg-rose-400" />
        Struggling
      </li>
      <li className="flex items-center gap-1">
        <span className="h-3 w-3 rounded-sm bg-amber-300" />
        Mixed
      </li>
      <li className="flex items-center gap-1">
        <span className="h-3 w-3 rounded-sm bg-emerald-400" />
        Solid
      </li>
      <li className="flex items-center gap-1">
        <span className="h-3 w-3 rounded-sm bg-emerald-600" />
        Strong
      </li>
    </ul>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-md bg-slate-50 px-2.5 py-1 font-semibold text-slate-700">
      <span className="text-slate-400">{label}</span>{" "}
      <span className="tabular-nums text-slate-900">{value}</span>
    </span>
  );
}

function TopicList({
  title,
  empty,
  items,
  tone,
}: {
  title: string;
  empty: string;
  items: TopicSlice[];
  tone: "strong" | "weak";
}) {
  return (
    <div>
      <p
        className={`text-[10px] font-semibold uppercase tracking-wide ${
          tone === "strong" ? "text-emerald-700" : "text-rose-700"
        }`}
      >
        {title}
      </p>
      {items.length ? (
        <ul className="mt-1 space-y-1">
          {items.map((t) => (
            <li
              key={`${t.contest}|${t.topic}`}
              className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2 py-1 text-xs"
            >
              <span className="min-w-0 font-medium text-slate-800">
                <span className="block text-[10px] leading-tight text-slate-400">
                  {contestLabel(t.contest)}
                </span>
                <span className="block truncate leading-snug">{t.topic}</span>
              </span>
              <span
                className={`shrink-0 font-bold tabular-nums ${
                  tone === "strong" ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {t.accuracy}%
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-slate-500">{empty}</p>
      )}
    </div>
  );
}
