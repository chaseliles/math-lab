"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ContestType } from "@prisma/client";
import { CONTEST_LIST, CONTESTS } from "@/lib/contests";
import {
  type CourseSettings,
  type ThemeId,
  THEME_LIST,
  parseCourseSettings,
  serializeCourseSettings,
} from "@/lib/course-settings";
import {
  addCourseInstructor,
  removeCourseInstructor,
  updateCourseSettings,
} from "@/lib/instructor-actions";
import { rotateCoachInvite } from "@/lib/season-actions";

export type CourseCoach = {
  id: string;
  name: string;
  username: string;
  staffRole: string;
  isOwner: boolean;
};

export type CourseRow = {
  id: string;
  title: string;
  description: string;
  joinCode: string;
  coachInviteCode: string | null;
  settingsJson: string;
  enrollmentCount: number;
  ownerName: string;
  ownerId: string;
  coaches: CourseCoach[];
};

export function CourseConfigClient({ course }: { course: CourseRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description);
  const [settings, setSettings] = useState<CourseSettings>(() =>
    parseCourseSettings(course.settingsJson)
  );
  const [tab, setTab] = useState<ContestType>("MATHEMATICS");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [coaches, setCoaches] = useState<CourseCoach[]>(course.coaches);
  const [coachUsername, setCoachUsername] = useState("");
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachErr, setCoachErr] = useState<string | null>(null);
  const [coachMsg, setCoachMsg] = useState<string | null>(null);

  const activeContest = settings.contests[tab]!;
  const enabledCount = useMemo(
    () => CONTEST_LIST.filter((c) => settings.contests[c.id]?.enabled).length,
    [settings]
  );
  const topicEnabledCount = useMemo(() => {
    const t = settings.contests[tab]?.topics || {};
    return Object.values(t).filter((x) => x.enabled).length;
  }, [settings, tab]);

  function patchContest(
    contest: ContestType,
    patch: Partial<NonNullable<CourseSettings["contests"][ContestType]>>
  ) {
    setSettings((s) => ({
      ...s,
      contests: {
        ...s.contests,
        [contest]: { ...s.contests[contest]!, ...patch },
      },
    }));
  }

  function patchTopic(
    contest: ContestType,
    topic: string,
    patch: Partial<{
      enabled: boolean;
      learnCount: number;
      drillCount: number;
      notes: string;
    }>
  ) {
    setSettings((s) => {
      const cs = s.contests[contest]!;
      return {
        ...s,
        contests: {
          ...s.contests,
          [contest]: {
            ...cs,
            topics: {
              ...cs.topics,
              [topic]: { ...cs.topics[topic]!, ...patch },
            },
          },
        },
      };
    });
  }

  function save() {
    setMsg(null);
    setErr(null);
    const fd = new FormData();
    fd.set("id", course.id);
    fd.set("title", title);
    fd.set("description", description);
    fd.set("settingsJson", serializeCourseSettings(settings));
    startTransition(async () => {
      const res = await updateCourseSettings(fd);
      if (res && "error" in res && res.error) setErr(res.error);
      else setMsg("Saved course configuration.");
    });
  }

  async function addCoach() {
    setCoachErr(null);
    setCoachMsg(null);
    setCoachBusy(true);
    try {
      const fd = new FormData();
      fd.set("courseId", course.id);
      fd.set("username", coachUsername.trim());
      const res = await addCourseInstructor(fd);
      if (res && "error" in res && res.error) {
        setCoachErr(res.error);
        return;
      }
      if (res && "ok" in res && res.ok && "coach" in res && res.coach) {
        setCoaches((list) => {
          if (list.some((c) => c.id === res.coach!.id)) return list;
          return [
            ...list,
            {
              id: res.coach!.id,
              name: res.coach!.name,
              username: res.coach!.username,
              staffRole: res.coach!.role,
              isOwner: false,
            },
          ];
        });
        setCoachUsername("");
        setCoachMsg(`Added ${res.coach.name} as co-coach.`);
        router.refresh();
      }
    } finally {
      setCoachBusy(false);
    }
  }

  async function removeCoach(userId: string) {
    if (!confirm("Remove this coach from the course?")) return;
    setCoachErr(null);
    setCoachMsg(null);
    setCoachBusy(true);
    try {
      const fd = new FormData();
      fd.set("courseId", course.id);
      fd.set("userId", userId);
      const res = await removeCourseInstructor(fd);
      if (res && "error" in res && res.error) {
        setCoachErr(res.error);
        return;
      }
      setCoaches((list) => list.filter((c) => c.id !== userId));
      setCoachMsg("Coach removed.");
      router.refresh();
    } finally {
      setCoachBusy(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-white/[0.04]"
      >
        <div className="min-w-0">
          <h3 className="font-bold text-[color:var(--lab-ink)]">{course.title}</h3>
          <p className="mt-0.5 text-sm text-[color:var(--lab-dim)]">
            {course.description || "No description"}
          </p>
          <p className="mt-2 text-sm">
            Student join code:{" "}
            <code className="rounded bg-white/10 px-2 py-0.5 font-bold text-[color:var(--lab-ink)]">
              {course.joinCode}
            </code>
          </p>
          <p className="mt-1 text-xs text-[color:var(--lab-faint)]">
            {course.enrollmentCount} enrolled · owner {course.ownerName} ·{" "}
            {coaches.length} coach{coaches.length === 1 ? "" : "es"} ·{" "}
            {enabledCount} event{enabledCount === 1 ? "" : "s"} hosted
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {CONTEST_LIST.map((c) => {
              const cs = settings.contests[c.id];
              if (!cs?.enabled) return null;
              return (
                <span
                  key={c.id}
                  className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[color:var(--lab-ink)]"
                >
                  {c.shortName}
                </span>
              );
            })}
          </div>
        </div>
        <span className="lab-pill lab-pill-sm lab-pill-ghost shrink-0">
          {open ? "Hide config" : "Configure"}
        </span>
      </button>

      {open && (
        <div className="border-t border-white/10 bg-white/[0.03] p-4 ml-step-in">
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                Course title
              </span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-[color:var(--lab-ink)]"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                Description
              </span>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-[color:var(--lab-ink)]"
              />
            </label>
          </div>

          <section className="mb-5 rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <h4 className="text-sm font-bold text-[color:var(--lab-ink)]">Coaches</h4>
            <p className="mt-1 text-xs text-[color:var(--lab-dim)]">
              Co-instructors share <strong>full access</strong>: class dashboard,
              students, grades, and this course config. They need an Instructor
              (or Admin) account first.
            </p>
            <form
              action={rotateCoachInvite}
              className="mt-3 flex flex-wrap items-end gap-2 text-sm"
            >
              <input type="hidden" name="courseId" value={course.id} />
              <div>
                <p className="text-xs font-semibold text-[color:var(--lab-faint)]">
                  Coach invite
                </p>
                <code className="rounded bg-white/10 px-2 py-1 text-[color:var(--lab-ink)]">
                  {course.coachInviteCode || "none yet"}
                </code>
              </div>
              <button className="lab-pill lab-pill-sm lab-pill-ghost">
                New invite code
              </button>
            </form>
            <ul className="mt-3 space-y-2">
              {coaches.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[color:var(--lab-ink)]">
                      {c.name}
                      {c.isOwner ? (
                        <span className="ml-2 rounded-full bg-[rgba(77,138,255,0.16)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#c5d4ff]">
                          Owner
                        </span>
                      ) : (
                        <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#6ee7b7]">
                          Coach
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-[color:var(--lab-dim)]">{c.username}</p>
                  </div>
                  {!c.isOwner && (
                    <button
                      type="button"
                      disabled={coachBusy}
                      onClick={() => void removeCoach(c.id)}
                      className="lab-pill lab-pill-sm lab-pill-ghost shrink-0 text-[#fb7185] disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="min-w-[12rem] flex-1 text-sm">
                <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                  Add coach by username
                </span>
                <input
                  value={coachUsername}
                  onChange={(e) => setCoachUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="username"
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-[color:var(--lab-ink)]"
                  disabled={coachBusy}
                />
              </label>
              <button
                type="button"
                disabled={coachBusy || !coachUsername.trim()}
                onClick={() => void addCoach()}
                className="lab-pill lab-pill-solid disabled:opacity-50"
              >
                {coachBusy ? "Working…" : "Add coach"}
              </button>
            </div>
            {coachErr && (
              <p className="mt-2 text-sm text-[#fb7185]">{coachErr}</p>
            )}
            {coachMsg && (
              <p className="mt-2 text-sm text-[#6ee7b7]">{coachMsg}</p>
            )}
          </section>

          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[color:var(--lab-faint)]">
            Events you host
          </p>
          <p className="mb-3 text-xs text-[color:var(--lab-dim)]">
            Turn on the competitions this class runs. The dashboard, bank,
            and student app only show these.
          </p>
          <div className="mb-4 flex flex-wrap gap-2">
            {CONTEST_LIST.map((c) => {
              const on = settings.contests[c.id]?.enabled;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const next = !on;
                    patchContest(c.id, { enabled: next });
                    if (next) {
                      setTab(c.id);
                      return;
                    }
                    if (tab !== c.id) return;
                    const rest = CONTEST_LIST.find(
                      (x) => x.id !== c.id && settings.contests[x.id]?.enabled
                    );
                    if (rest) setTab(rest.id);
                  }}
                  className={`lab-pill lab-pill-sm ${
                    on ? "lab-pill-solid" : "lab-pill-ghost"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="mb-3 flex flex-wrap gap-1 border-b border-white/10 pb-2">
            {CONTEST_LIST.filter((c) => settings.contests[c.id]?.enabled).map(
              (c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setTab(c.id)}
                  className={`lab-pill lab-pill-sm ${
                    tab === c.id ? "lab-pill-solid" : "lab-pill-ghost"
                  }`}
                >
                  {c.shortName}
                </button>
              )
            )}
          </div>

          {activeContest?.enabled ? (
            <div className="space-y-4">
              <div>
                <p className="mb-1.5 text-sm font-medium text-[color:var(--lab-ink)]">
                  Color scheme for {CONTESTS[tab].name}
                </p>
                <p className="mb-2 text-xs text-[color:var(--lab-dim)]">
                  Used for this contest inside the course (cards, session accents).
                </p>
                <div className="flex flex-wrap gap-2">
                  {THEME_LIST.map((t) => {
                    const selected = activeContest.themeId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          patchContest(tab, { themeId: t.id as ThemeId })
                        }
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left ${
                          selected
                            ? "border-[rgba(77,138,255,0.55)] bg-[rgba(77,138,255,0.16)]"
                            : "border-white/10 bg-white/[0.04]"
                        }`}
                        title={t.label}
                      >
                        <span
                          className={`h-8 w-8 rounded-lg bg-gradient-to-br ${t.gradient} shadow-sm`}
                        />
                        <span className="text-xs font-semibold text-[color:var(--lab-ink)]">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[color:var(--lab-ink)]">
                      Topics covered
                    </p>
                    <p className="text-xs text-[color:var(--lab-dim)]">
                      {topicEnabledCount} of {CONTESTS[tab].topics.length}{" "}
                      enabled · set Learn / Drill sizes per topic
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#c5d4ff] hover:underline"
                      onClick={() => {
                        const topics = { ...activeContest.topics };
                        for (const name of Object.keys(topics)) {
                          topics[name] = { ...topics[name]!, enabled: true };
                        }
                        patchContest(tab, { topics });
                      }}
                    >
                      Enable all
                    </button>
                    <button
                      type="button"
                      className="text-xs font-semibold text-[color:var(--lab-dim)] hover:underline"
                      onClick={() => {
                        const topics = { ...activeContest.topics };
                        for (const name of Object.keys(topics)) {
                          topics[name] = { ...topics[name]!, enabled: false };
                        }
                        patchContest(tab, { topics });
                      }}
                    >
                      Disable all
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {CONTESTS[tab].topics.map((topic) => {
                    const t = activeContest.topics[topic]!;
                    return (
                      <div
                        key={topic}
                        className={`rounded-xl border bg-white/[0.04] p-3 ${
                          t.enabled
                            ? "border-white/10"
                            : "border-white/5 opacity-60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[color:var(--lab-ink)]">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                              checked={t.enabled}
                              onChange={(e) =>
                                patchTopic(tab, topic, {
                                  enabled: e.target.checked,
                                })
                              }
                            />
                            {topic}
                          </label>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <label className="flex items-center gap-1 text-[color:var(--lab-dim)]">
                              Learn
                              <input
                                type="number"
                                min={1}
                                max={30}
                                disabled={!t.enabled}
                                value={t.learnCount}
                                onChange={(e) =>
                                  patchTopic(tab, topic, {
                                    learnCount: Number(e.target.value) || 5,
                                  })
                                }
                                className="w-14 rounded-lg border border-white/10 bg-[#0b0b10] px-1.5 py-1 text-[color:var(--lab-ink)] disabled:opacity-40"
                              />
                            </label>
                            <label className="flex items-center gap-1 text-[color:var(--lab-dim)]">
                              Drill
                              <input
                                type="number"
                                min={1}
                                max={40}
                                disabled={!t.enabled}
                                value={t.drillCount}
                                onChange={(e) =>
                                  patchTopic(tab, topic, {
                                    drillCount: Number(e.target.value) || 8,
                                  })
                                }
                                className="w-14 rounded-lg border border-white/10 bg-[#0b0b10] px-1.5 py-1 text-[color:var(--lab-ink)] disabled:opacity-40"
                              />
                            </label>
                          </div>
                        </div>
                        <input
                          type="text"
                          disabled={!t.enabled}
                          value={t.notes}
                          onChange={(e) =>
                            patchTopic(tab, topic, { notes: e.target.value })
                          }
                          placeholder="Instructor note for this topic (optional)"
                          className="mt-2 w-full rounded-lg border border-white/10 bg-[#0b0b10] px-2.5 py-1.5 text-xs text-[color:var(--lab-ink)] disabled:opacity-40"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-[color:var(--lab-dim)]">
              This contest is disabled for the course. Enable it above to
              configure colors and topics.
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={pending}
              onClick={() => save()}
              className="lab-pill lab-pill-solid disabled:opacity-50"
            >
              {pending ? "Saving…" : "Save configuration"}
            </button>
            {msg && <p className="text-sm text-[#6ee7b7]">{msg}</p>}
            {err && <p className="text-sm text-[#fb7185]">{err}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
