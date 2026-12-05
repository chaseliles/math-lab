"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import Link from "next/link";
import {
  ClassBoardProvider,
  useClassBoard,
  type ContestFilter,
  type RankSort,
} from "@/components/dashboard/ClassBoardProvider";
import type { ClassPerformance } from "@/lib/class-performance";
import type { ContestMeta } from "@/lib/contests";
import { formatPracticeTime } from "@/lib/performance-format";

const SORTS: { id: RankSort; label: string }[] = [
  { id: "accuracy", label: "Accuracy" },
  { id: "effort", label: "Time" },
  { id: "answers", label: "Answers" },
  { id: "struggles", label: "Needs help" },
];

const SHORT: Record<string, string> = {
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

function swatchClass(
  accuracy: number | null,
  practiced: boolean
): string {
  if (!practiced || accuracy == null) return "lab-swatch-none";
  if (accuracy < 50) return "lab-swatch-bad";
  if (accuracy < 75) return "lab-swatch-mix";
  if (accuracy < 90) return "lab-swatch-ok";
  return "lab-swatch-hot";
}

function reduceMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function LabSeg({
  value,
  onChange,
  hosted,
}: {
  value: string;
  onChange: (id: ContestFilter) => void;
  hosted: ContestMeta[];
}) {
  const filters: [string, string][] = [
    ...(hosted.length > 1 ? ([["ALL", "All"]] as [string, string][]) : []),
    ...hosted.map((c) => [c.id, c.shortName] as [string, string]),
  ];
  const wrapRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const readyRef = useRef(false);

  const place = useCallback((instant?: boolean) => {
    const wrap = wrapRef.current;
    const thumb = thumbRef.current;
    const on = wrap?.querySelector("button.is-on") as HTMLElement | null;
    if (!wrap || !thumb || !on) return;
    const wr = wrap.getBoundingClientRect();
    const br = on.getBoundingClientRect();
    const snap = instant || !readyRef.current || reduceMotion();
    thumb.classList.toggle("is-snap", snap);
    thumb.style.width = `${Math.round(br.width)}px`;
    thumb.style.height = `${Math.round(br.height)}px`;
    thumb.style.transform = `translate3d(${Math.round(br.left - wr.left)}px, ${Math.round(br.top - wr.top)}px, 0)`;
    if (!readyRef.current) {
      requestAnimationFrame(() => {
        readyRef.current = true;
        thumb.classList.remove("is-snap");
      });
    }
  }, []);

  useLayoutEffect(() => {
    place();
  }, [place, value]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => place(true));
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [place]);

  return (
    <div className="lab-seg" role="group" aria-label="Contest" ref={wrapRef}>
      <span className="lab-seg-thumb" ref={thumbRef} aria-hidden />
      {filters.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={value === id ? "is-on" : ""}
          aria-pressed={value === id}
          onClick={() => onChange(id as ContestFilter)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function LabDashboard({
  data,
  stats,
  hosted,
  showTour = false,
}: {
  data: ClassPerformance;
  stats: { label: string; value: string }[];
  hosted: ContestMeta[];
  showTour?: boolean;
}) {
  return (
    <ClassBoardProvider
      data={data}
      hosted={hosted.map((c) => c.id)}
    >
      <LabInner
        stats={stats}
        hosted={hosted}
        empty={!data.students.length}
        showTour={showTour}
      />
    </ClassBoardProvider>
  );
}

function LabInner({
  stats,
  hosted,
  empty,
  showTour,
}: {
  stats: { label: string; value: string }[];
  hosted: ContestMeta[];
  empty: boolean;
  showTour: boolean;
}) {
  const {
    contest,
    setContest,
    ranked,
    sort,
    setSort,
    query,
    setQuery,
    selectedId,
    setSelectedId,
    data,
  } = useClassBoard();
  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef(new Map<string, HTMLLIElement>());

  const groups = useMemo(
    () =>
      contest === "ALL"
        ? hosted
        : hosted.filter((c) => c.id === contest),
    [contest, hosted]
  );

  const heat = useMemo(() => {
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

  const selectStudent = useCallback(
    (id: string | null) => {
      setSelectedId(id);
    },
    [setSelectedId]
  );

  useLayoutEffect(() => {
    if (!selectedId) return;
    const el = itemRefs.current.get(selectedId);
    if (!el) return;
    const id = window.setTimeout(() => {
      el.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: reduceMotion() ? "auto" : "smooth",
      });
    }, 40);
    return () => window.clearTimeout(id);
  }, [selectedId]);

  const weak = useMemo(() => {
    const allow = new Set(hosted.map((c) => c.id));
    let topics = data.topics.filter((t) => allow.has(t.contest));
    if (contest !== "ALL") {
      topics = topics.filter((t) => t.contest === contest);
    }
    return [...topics]
      .sort((a, b) => a.avgAccuracy - b.avgAccuracy)
      .slice(0, 6);
  }, [data.topics, contest, hosted]);

  return (
    <div className="lab-page">
      <header className="lab-hero">
        <div>
          <h1>Dashboard</h1>
          <p>Where the class stands</p>
        </div>
        <div className="lab-actions">
          {showTour ? (
            <Link href="/instructor/tour" className="lab-pill lab-pill-ghost">
              Demo tour
            </Link>
          ) : null}
          <Link href="/instructor/students" className="lab-pill lab-pill-solid">
            Students
          </Link>
          <Link href="/instructor/content" className="lab-pill lab-pill-ghost">
            Content Studio
          </Link>
        </div>
      </header>

      <ul className="lab-stats">
        {stats.map((s) => (
          <li key={s.label}>
            <b>{s.value}</b>
            {s.label}
          </li>
        ))}
      </ul>

      {empty ? (
        <div className="lab-card lab-empty">No students on the roster yet.</div>
      ) : (
        <>
          <section className="lab-stage">
            <div className="lab-main">
              <div className="lab-toolbar">
                <h2>Mastery</h2>
                {hosted.length > 1 ? (
                  <LabSeg
                    value={contest}
                    onChange={setContest}
                    hosted={hosted}
                  />
                ) : hosted[0] ? (
                  <span className="lab-hosted-one">{hosted[0].name}</span>
                ) : null}
              </div>
              {weak.length ? (
                <div className="lab-weak">
                  {weak.slice(0, 4).map((t) => (
                    <span key={`${t.contest}|${t.topic}`}>
                      {t.topic}
                      <b>{t.avgAccuracy}%</b>
                    </span>
                  ))}
                </div>
              ) : null}
              <div style={{ overflowX: "auto" }}>
                <table className="lab-map">
                  <thead>
                    {contest === "ALL" ? (
                      <tr>
                        <th />
                        {groups.map((g) => (
                          <th key={g.id} colSpan={g.topics.length}>
                            {g.shortName}
                          </th>
                        ))}
                      </tr>
                    ) : null}
                    <tr>
                      <th>Student</th>
                      {groups.flatMap((g) =>
                        g.topics.map((topic) => (
                          <th key={`${g.id}|${topic}`} title={topic}>
                            {SHORT[topic] || topic}
                          </th>
                        ))
                      )}
                    </tr>
                  </thead>
                  <tbody key={contest}>
                    {ranked.map((s, i) => {
                      const on = selectedId === s.id;
                      return (
                        <tr
                          key={s.id}
                          className={on ? "lab-row is-on" : "lab-row"}
                          style={{ ["--i" as string]: Math.min(i, 12) }}
                        >
                          <td>
                            <button
                              type="button"
                              className={on ? "lab-name is-on" : "lab-name"}
                              onClick={() =>
                                selectStudent(on ? null : s.id)
                              }
                            >
                              {s.name}
                            </button>
                          </td>
                          {groups.flatMap((g) =>
                            g.topics.map((topic) => {
                              const cell = heat.get(
                                `${s.id}|${g.id}|${topic}`
                              );
                              const signed = s.signedContests.includes(g.id);
                              const practiced = cell != null;
                              if (!signed && !practiced) {
                                return <td key={`${g.id}|${topic}`} />;
                              }
                              return (
                                <td key={`${g.id}|${topic}`}>
                                  <button
                                    type="button"
                                    className="lab-cell"
                                    aria-label={`${s.name} ${topic}`}
                                    onClick={() =>
                                      selectStudent(on ? null : s.id)
                                    }
                                  >
                                    <span
                                      className={`lab-swatch ${swatchClass(
                                        cell?.accuracy ?? null,
                                        practiced
                                      )}`}
                                    />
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
            </div>

            <aside className="lab-rail">
              <div className="lab-rail-body">
              <h2>Ranking</h2>
              <input
                className="lab-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by name"
              />
              <div className="lab-sort" role="group" aria-label="Sort">
                {SORTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={sort === s.id ? "is-on" : ""}
                    aria-pressed={sort === s.id}
                    onClick={() => setSort(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <ul className="lab-list" ref={listRef} key={contest}>
                {ranked.map((s, i) => {
                  const on = selectedId === s.id;
                  const rank = i + 1;
                  return (
                    <li
                      key={`${sort}:${s.id}`}
                      className={on ? "lab-rank-card is-on" : "lab-rank-card"}
                      style={{ ["--i" as string]: Math.min(i, 12) }}
                      ref={(el) => {
                        if (el) itemRefs.current.set(s.id, el);
                        else itemRefs.current.delete(s.id);
                      }}
                    >
                      <button
                        type="button"
                        className="lab-rank"
                        onClick={() => selectStudent(on ? null : s.id)}
                      >
                        <span className="lab-num">{rank}</span>
                        <span>
                          <b>{s.name}</b>
                          <small>
                            {s.answers} ans · {formatPracticeTime(s.practiceSec)}
                          </small>
                        </span>
                        <span className="lab-pct">
                          {s.answers ? `${s.accuracy}%` : "—"}
                        </span>
                      </button>
                      <div className="lab-rank-extra" aria-hidden={!on}>
                        <div className="lab-rank-extra-inner">
                          <ul className="lab-inspect-meta">
                            <li>
                              <b>{s.sessions}</b>{" "}
                              {s.sessions === 1 ? "session" : "sessions"}
                            </li>
                            <li>
                              <b>{s.xp}</b> XP
                            </li>
                            {s.strengths[0] ? (
                              <li>
                                Strong {s.strengths[0].topic}{" "}
                                <b>{s.strengths[0].accuracy}%</b>
                              </li>
                            ) : null}
                          </ul>
                          {s.struggles[0] ? (
                            <p className="lab-inspect-note">
                              Needs {s.struggles[0].topic} (
                              {s.struggles[0].accuracy}%)
                            </p>
                          ) : null}
                          <div
                            className="lab-actions"
                            style={{ marginTop: "0.65rem" }}
                          >
                            <Link
                              href={`/instructor/students/${s.id}`}
                              className="lab-pill lab-pill-solid"
                            >
                              Profile
                            </Link>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              </div>
            </aside>
          </section>
        </>
      )}
    </div>
  );
}
