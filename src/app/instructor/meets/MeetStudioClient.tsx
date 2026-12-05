"use client";

import { useMemo, useState } from "react";
import { MEET_LEVELS, MEET_LEVEL_LABEL } from "@/lib/meets";
import { createMeetEvent, deleteMeetEvent } from "@/lib/season-actions";
import {
  ContentWell,
  HeroActionButton,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import {
  SeasonCalendar,
  SeasonEventList,
  type SeasonCalEvent,
} from "@/components/season/SeasonCalendar";

const dockField =
  "mt-0.5 w-full rounded-lg border border-white/15 bg-slate-950/40 px-2.5 py-2 text-sm text-white [color-scheme:dark]";

function toLocalInput(day: string, time = "08:00") {
  return `${day}T${time}`;
}

export function MeetStudioClient({
  courses,
  meets,
  below,
}: {
  courses: { id: string; title: string }[];
  meets: {
    id: string;
    title: string;
    level: string;
    meetAt: string;
    notes: string;
    courseTitle: string;
  }[];
  below?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"month" | "list">("month");
  const todayKey = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);
  const [selectedDay, setSelectedDay] = useState(todayKey);

  const events: SeasonCalEvent[] = meets.map((m) => ({
    id: m.id,
    title: m.title,
    at: m.meetAt,
    kind: m.level,
    subtitle: m.courseTitle,
  }));

  const selectedMeets = meets.filter((m) => {
    const d = new Date(m.meetAt);
    const pad = (n: number) => String(n).padStart(2, "0");
    return (
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` ===
      selectedDay
    );
  });

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title="Season"
        description="Meet calendar and the varsity four. Same dates students see under Classwork."
        stats={[{ label: "meets", value: meets.length, tone: "text-teal-300" }]}
        actions={
          <HeroActions>
            <HeroActionButton
              active={open}
              icon="+"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
            >
              Add meet
            </HeroActionButton>
            <HeroActionLink href="/instructor/assign" icon="→">
              Assign
            </HeroActionLink>
          </HeroActions>
        }
      >
        {open ? (
          <form
            action={createMeetEvent}
            className="rounded-xl border border-white/10 bg-white/[0.06] p-3 sm:p-3.5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-200/90">
              Season date
            </p>
            {!courses.length ? (
              <p className="mt-2 text-sm text-amber-100">Create a course first.</p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="text-[11px] font-medium text-slate-400">
                  Course
                  <select name="courseId" className={dockField}>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-400">
                  Title
                  <input
                    name="title"
                    required
                    placeholder="District — Waco"
                    className={dockField}
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-400">
                  Level
                  <select name="level" className={dockField}>
                    {MEET_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {MEET_LEVEL_LABEL[l]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-400">
                  When
                  <input
                    key={selectedDay}
                    type="datetime-local"
                    name="meetAt"
                    required
                    defaultValue={toLocalInput(selectedDay)}
                    className={dockField}
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-400 sm:col-span-2">
                  Notes
                  <input name="notes" className={dockField} />
                </label>
                <div>
                  <button className="lab-pill lab-pill-solid">
                    Save meet
                  </button>
                </div>
              </div>
            )}
          </form>
        ) : null}
      </PageHero>

      <ContentWell className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setView("month")}
            className={`lab-pill lab-pill-sm ${
              view === "month" ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={`lab-pill lab-pill-sm ${
              view === "list" ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            List
          </button>
          <ul className="ml-auto hidden flex-wrap gap-1.5 md:flex">
            {MEET_LEVELS.filter((l) => l !== "Other").map((l) => (
              <li
                key={l}
                className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[color:var(--lab-dim)]"
              >
                {MEET_LEVEL_LABEL[l]}
              </li>
            ))}
          </ul>
        </div>

        {view === "month" ? (
          <SeasonCalendar
            events={events}
            selectedDay={selectedDay}
            onSelectDay={(day) => {
              setSelectedDay(day);
            }}
            footer={
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="lab-pill lab-pill-sm lab-pill-solid"
                >
                  Add meet on this day
                </button>
                {selectedMeets.map((m) => (
                  <form key={m.id} action={deleteMeetEvent}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="text-xs font-semibold text-rose-700 hover:underline">
                      Remove {m.title}
                    </button>
                  </form>
                ))}
              </div>
            }
          />
        ) : (
          <SeasonEventList
            events={events}
            trailing={(ev) => (
              <form action={deleteMeetEvent}>
                <input type="hidden" name="id" value={ev.id} />
                <button className="text-xs font-semibold text-rose-700">
                  Remove
                </button>
              </form>
            )}
          />
        )}
      </ContentWell>
      {below}
    </PageShell>
  );
}
