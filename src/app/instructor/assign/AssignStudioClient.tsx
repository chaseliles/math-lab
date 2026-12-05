"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ContestMeta } from "@/lib/contests";
import { MEET_LEVELS, MEET_LEVEL_LABEL } from "@/lib/meets";
import {
  createPublishedAssignment,
  unpublishAssignment,
} from "@/lib/assignment-actions";
import {
  ContentWell,
  HeroActionButton,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import { Card } from "@/components/ui/Card";

export type AssignRow = {
  id: string;
  title: string;
  kind: string;
  publishState: string;
  contest: string;
  dueAt: string | null;
  courseTitle: string;
  sessions: number;
};

export type ReadinessChip = {
  contest: string;
  name: string;
  eligible: number;
  target: number;
  ready: boolean;
  wikiPct: number;
  drafts: number;
  shortBy: number;
};

const dockField =
  "mt-0.5 w-full rounded-lg border border-white/15 bg-slate-950/40 px-2.5 py-2 text-sm text-white";

export function AssignStudioClient({
  courses,
  topics,
  years,
  assignments,
  readiness,
  hosted,
}: {
  courses: { id: string; title: string }[];
  topics: string[];
  years: number[];
  assignments: AssignRow[];
  readiness: ReadinessChip[];
  hosted: ContestMeta[];
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("MOCK");
  const [contest, setContest] = useState<string>(
    hosted[0]?.id || "MATHEMATICS"
  );

  const topicChoices = useMemo(() => {
    const prefix = contest ? `${contest}::` : "";
    return topics
      .filter((t) => t.startsWith(prefix))
      .map((t) => t.slice(prefix.length))
      .filter(Boolean);
  }, [topics, contest]);

  const openCount = assignments.filter((a) => a.publishState === "PUBLISHED")
    .length;

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title="Assign"
        titleAccent="Work"
        description="Publish a full mock or a short drill to a roster. Students see it under Classwork."
        stats={[
          { label: "open", value: openCount, tone: "text-emerald-300" },
          { label: "courses", value: courses.length, tone: "text-indigo-300" },
        ]}
        actions={
          <HeroActions>
            <HeroActionButton
              active={open}
              icon="+"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
            >
              New assignment
            </HeroActionButton>
            <HeroActionLink href="/instructor/assign/board" icon="→">
              Completion
            </HeroActionLink>
            <HeroActionLink href="/instructor/content" icon="→">
              Bank
            </HeroActionLink>
          </HeroActions>
        }
      >
        {open ? (
          <form
            action={createPublishedAssignment}
            className="rounded-xl border border-white/10 bg-white/[0.06] p-3 sm:p-3.5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-200/90">
              Publish to class
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Mocks lock the same form for everyone. Drills draw from the bank
              by topic. Students pick it up on Classwork.
            </p>
            {!courses.length ? (
              <p className="mt-3 text-sm text-amber-100">
                Create a course first, then you can assign work.
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-[11px] font-medium text-slate-400">
                  Course
                  <select name="courseId" required className={dockField}>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-400 sm:col-span-2 lg:col-span-2">
                  Title
                  <input
                    name="title"
                    required
                    placeholder="Inv B Math — due Friday"
                    className={dockField}
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-400">
                  Contest
                  <select
                    name="contest"
                    value={contest}
                    onChange={(e) => setContest(e.target.value)}
                    className={dockField}
                  >
                    {hosted.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-400">
                  Kind
                  <select
                    name="kind"
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                    className={dockField}
                  >
                    <option value="MOCK">Full mock (same form)</option>
                    <option value="DRILL">Topic drill</option>
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-400">
                  Due
                  <input
                    type="datetime-local"
                    name="dueAt"
                    className={`${dockField} [color-scheme:dark]`}
                  />
                </label>
                {kind === "DRILL" ? (
                  <>
                    <label className="text-[11px] font-medium text-slate-400">
                      Drill size
                      <input
                        type="number"
                        name="problemCount"
                        defaultValue={10}
                        min={5}
                        max={40}
                        className={dockField}
                      />
                    </label>
                    <label className="text-[11px] font-medium text-slate-400">
                      Topic
                      <input
                        name="topicFilter"
                        list="assign-topics"
                        placeholder="All topics"
                        className={dockField}
                      />
                      <datalist id="assign-topics">
                        {topicChoices.map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="text-[11px] font-medium text-slate-400">
                      Form year
                      <select name="sourceYear" className={dockField}>
                        <option value="">Any year</option>
                        {years.map((y) => (
                          <option key={y} value={y}>
                            {y}–{y + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] font-medium text-slate-400">
                      Meet
                      <select name="sourceMeet" className={dockField}>
                        <option value="">Any meet</option>
                        {MEET_LEVELS.map((l) => (
                          <option key={l} value={l}>
                            {MEET_LEVEL_LABEL[l]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                <label className="flex items-center gap-2 text-xs text-slate-300 sm:col-span-2 lg:col-span-3">
                  <input type="checkbox" name="allowPartial" value="1" />
                  Allow a short scrimmage if the bank is thin
                </label>
                <div className="sm:col-span-2 lg:col-span-3">
                  <button type="submit" className="lab-pill lab-pill-solid">
                    Publish to class
                  </button>
                </div>
              </div>
            )}
          </form>
        ) : null}
      </PageHero>

      <ContentWell className="space-y-4">
        <section>
          <h2 className="studio-section-title mb-2.5">Bank readiness</h2>
          <div className="grid gap-2 md:grid-cols-3">
            {readiness.map((c) => (
              <Card key={c.contest} className="!p-3">
                <div className="flex items-center justify-between text-sm">
                  <strong>{c.name}</strong>
                  <span
                    className={
                      c.ready ? "text-emerald-700" : "text-amber-800"
                    }
                  >
                    {c.eligible}/{c.target}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Wiki {c.wikiPct}% · {c.drafts} drafts
                  {c.ready ? "" : ` · short ${c.shortBy}`}
                </p>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <h2 className="studio-section-title mb-2.5">Recent assignments</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-[color:var(--lab-faint)]">
                <tr>
                  <th className="px-1 py-2">Title</th>
                  <th className="px-1 py-2">Course</th>
                  <th className="px-1 py-2">Due</th>
                  <th className="px-1 py-2">Starts</th>
                  <th className="px-1 py-2" />
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id} className="border-t border-white/[0.06]">
                    <td className="px-1 py-2.5">
                      <Link
                        href={`/instructor/assign/${a.id}`}
                        className="font-medium text-[color:var(--lab-ink)] hover:underline"
                      >
                        {a.title}
                      </Link>
                      <span className="ml-2 text-[10px] uppercase text-slate-500">
                        {a.kind} · {a.publishState}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{a.courseTitle}</td>
                    <td className="px-3 py-2 text-slate-600">
                      {a.dueAt ? new Date(a.dueAt).toLocaleString() : "—"}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{a.sessions}</td>
                    <td className="px-3 py-2">
                      {a.publishState === "PUBLISHED" ? (
                        <form action={unpublishAssignment}>
                          <input type="hidden" name="id" value={a.id} />
                          <button className="text-xs font-semibold text-rose-700">
                            Unpublish
                          </button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {!assignments.length ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-slate-500">
                      Nothing assigned yet. Use New assignment in the header.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </ContentWell>
    </PageShell>
  );
}
