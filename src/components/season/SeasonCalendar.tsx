"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MEET_LEVEL_LABEL, meetLevelTone } from "@/lib/meets";
import { cn } from "@/lib/utils";

export type SeasonCalEvent = {
  id: string;
  title: string;
  at: string;
  kind: string;
  subtitle?: string;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dayKey(d: Date) {
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseEventDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1);
  if (Number.isNaN(first.getTime())) return [];
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push(d);
  }
  return cells;
}

function formatClock(d: Date) {
  const h = d.getHours();
  const m = pad(d.getMinutes());
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

function formatLongDay(key: string) {
  const [y, mo, da] = key.split("-").map(Number);
  if (!y || !mo || !da) return key;
  const d = new Date(y, mo - 1, da);
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function CalendarSkeleton() {
  return (
    <div className="h-[28rem] animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
  );
}

export function SeasonCalendar({
  events,
  onSelectDay,
  selectedDay,
  footer,
}: {
  events: SeasonCalEvent[];
  onSelectDay?: (isoDay: string) => void;
  selectedDay?: string | null;
  footer?: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const today = useMemo(() => startOfDay(new Date()), []);
  const seed = events.map((e) => parseEventDate(e.at)).find(Boolean) || today;
  const [cursor, setCursor] = useState(
    () => new Date(seed.getFullYear(), seed.getMonth(), 1)
  );
  const [internalDay, setInternalDay] = useState<string | null>(null);

  const cells = useMemo(
    () => monthCells(cursor.getFullYear(), cursor.getMonth()),
    [cursor]
  );

  const byDay = useMemo(() => {
    const map = new Map<string, SeasonCalEvent[]>();
    for (const ev of events) {
      const d = parseEventDate(ev.at);
      if (!d) continue;
      const key = dayKey(d);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  if (!ready) return <CalendarSkeleton />;

  const fallbackDay = dayKey(
    today.getMonth() === cursor.getMonth() &&
      today.getFullYear() === cursor.getFullYear()
      ? today
      : cells[0] || today
  );
  const selected = selectedDay || internalDay || fallbackDay;
  const selectedEvents = selected ? byDay.get(selected) || [] : [];
  const monthLabel = `${MONTHS[cursor.getMonth()] || ""} ${cursor.getFullYear()}`;

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() =>
              setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))
            }
            className="lab-pill lab-pill-ghost flex h-8 w-8 items-center justify-center !px-0"
          >
            ‹
          </button>
          <h2 className="min-w-[10.5rem] text-center text-sm font-bold tracking-tight text-[color:var(--lab-ink)] sm:text-base">
            {monthLabel}
          </h2>
          <button
            type="button"
            aria-label="Next month"
            onClick={() =>
              setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))
            }
            className="lab-pill lab-pill-ghost flex h-8 w-8 items-center justify-center !px-0"
          >
            ›
          </button>
        </div>
        <button
          type="button"
          onClick={() =>
            setCursor(new Date(today.getFullYear(), today.getMonth(), 1))
          }
          className="lab-pill lab-pill-sm lab-pill-ghost"
        >
          Today
        </button>
      </div>

      <div className="grid grid-cols-7 border-b border-white/[0.06]">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="px-1 py-2 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--lab-faint,#9aa4bb)]"
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((d) => {
          const key = dayKey(d);
          const inMonth = d.getMonth() === cursor.getMonth();
          const isToday = sameDay(d, today);
          const isSelected = key === selected;
          const dayEvents = byDay.get(key) || [];
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setInternalDay(key);
                onSelectDay?.(key);
              }}
              className={cn(
                "ml-cal-day min-h-[4.75rem] border-b border-r border-white/[0.06] px-1 py-1 text-left [&:nth-child(7n)]:border-r-0 sm:min-h-[6.25rem] sm:px-1.5 sm:py-1.5",
                !inMonth && "text-[color:var(--lab-faint,#9aa4bb)] opacity-45",
                inMonth && "text-[color:var(--lab-ink,#f3f5fb)]",
                isSelected && "bg-[rgba(77,138,255,0.16)]"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                  isToday
                    ? "bg-white text-[#0a0a0c]"
                    : inMonth
                      ? "text-[color:var(--lab-ink,#f3f5fb)]"
                      : "text-[color:var(--lab-faint,#9aa4bb)]"
                )}
              >
                {d.getDate()}
              </span>
              <ul className="mt-1 space-y-0.5">
                {dayEvents.slice(0, 3).map((ev) => (
                  <li
                    key={ev.id}
                    className={cn(
                      "hidden truncate rounded border px-1 py-0.5 text-[10px] font-semibold leading-tight sm:block",
                      meetLevelTone(ev.kind)
                    )}
                    title={ev.title}
                  >
                    {ev.title}
                  </li>
                ))}
                {dayEvents.length > 0 ? (
                  <li className="flex flex-wrap gap-0.5 sm:hidden">
                    {dayEvents.slice(0, 4).map((ev) => (
                      <span
                        key={ev.id}
                        className={cn(
                          "h-1.5 w-1.5 rounded-full border",
                          meetLevelTone(ev.kind)
                        )}
                      />
                    ))}
                  </li>
                ) : null}
                {dayEvents.length > 3 ? (
                  <li className="hidden text-[10px] font-medium text-[color:var(--lab-faint)] sm:block">
                    +{dayEvents.length - 3} more
                  </li>
                ) : null}
              </ul>
            </button>
          );
        })}
      </div>

      <div className="space-y-2 border-t border-white/[0.06] px-3 py-3 sm:px-4">
        <p className="studio-section-title">{formatLongDay(selected)}</p>
        {selectedEvents.length ? (
          <ul className="space-y-1.5">
            {selectedEvents.map((ev) => {
              const when = parseEventDate(ev.at);
              return (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[color:var(--lab-ink)]">
                      {ev.title}
                    </p>
                    <p className="text-xs text-[color:var(--lab-dim)]">
                      {when ? formatClock(when) : ""}
                      {ev.subtitle ? ` · ${ev.subtitle}` : ""}
                      {` · ${MEET_LEVEL_LABEL[ev.kind] || ev.kind}`}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                      meetLevelTone(ev.kind)
                    )}
                  >
                    {MEET_LEVEL_LABEL[ev.kind] || ev.kind}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-[color:var(--lab-dim)]">Nothing on this day.</p>
        )}
        {footer}
      </div>
    </div>
  );
}

export function SeasonEventList({
  events,
  trailing,
}: {
  events: SeasonCalEvent[];
  trailing?: (ev: SeasonCalEvent) => ReactNode;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const groups = useMemo(() => {
    const map = new Map<string, SeasonCalEvent[]>();
    for (const ev of events) {
      const d = parseEventDate(ev.at);
      if (!d) continue;
      const key = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [events]);

  if (!ready) return <CalendarSkeleton />;

  if (!events.length) {
    return (
      <p className="rounded-2xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-[color:var(--lab-dim)]">
        No dates on the calendar yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map(([label, rows]) => (
        <section key={label}>
          <h3 className="studio-section-title mb-2">{label}</h3>
          <ul className="space-y-2">
            {rows.map((ev) => {
              const when = parseEventDate(ev.at);
              return (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[color:var(--lab-ink)]">{ev.title}</p>
                    <p className="text-xs text-[color:var(--lab-dim)]">
                      {when
                        ? `${MONTHS[when.getMonth()]} ${when.getDate()}, ${when.getFullYear()} · ${formatClock(when)}`
                        : ""}
                      {ev.subtitle ? ` · ${ev.subtitle}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                        meetLevelTone(ev.kind)
                      )}
                    >
                      {MEET_LEVEL_LABEL[ev.kind] || ev.kind}
                    </span>
                    {trailing?.(ev)}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
