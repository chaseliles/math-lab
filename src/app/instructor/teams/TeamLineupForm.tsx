"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ContestMeta } from "@/lib/contests";
import { saveTeamLineup } from "@/lib/season-actions";
import { teamMeetOutlook, type TeamScorecard } from "@/lib/team-outlook";

export function TeamLineupForm({
  courses,
  courseId,
  contest,
  hosted,
  students,
  selectedIds,
  scorecard,
}: {
  courses: { id: string; title: string }[];
  courseId: string;
  contest: string;
  hosted: ContestMeta[];
  students: { id: string; name: string; username: string }[];
  selectedIds: string[];
  scorecard: TeamScorecard | null;
}) {
  const router = useRouter();
  const [ids, setIds] = useState<string[]>(selectedIds);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function toggle(id: string) {
    setIds((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select
          className="rounded-lg border px-3 py-2 text-sm"
          value={courseId}
          onChange={(e) =>
            router.push(
              `/instructor/season?courseId=${e.target.value}&contest=${contest}`
            )
          }
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {hosted.length > 1 ? (
          <select
            className="rounded-lg border px-3 py-2 text-sm"
            value={contest}
            onChange={(e) =>
              router.push(
                `/instructor/season?courseId=${courseId}&contest=${e.target.value}`
              )
            }
          >
            {hosted.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : hosted[0] ? (
          <p className="self-center text-sm text-slate-600">{hosted[0].name}</p>
        ) : null}
      </div>

      {scorecard ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs uppercase text-slate-500">Best mock team total</p>
              <p className="text-2xl font-bold tabular-nums">{scorecard.teamScore}</p>
            </div>
            <p className="text-sm text-slate-500">
              {scorecard.counting} of 4 starters have a score
            </p>
          </div>
          {(() => {
            const look = teamMeetOutlook(scorecard.teamScore, scorecard.teamMax);
            return (
              <p className="mt-2 text-sm font-semibold text-[#c5d4ff]">
                {look.label}
                <span className="mt-0.5 block font-normal text-slate-600">
                  {look.hint}
                </span>
              </p>
            );
          })()}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData();
          fd.set("courseId", courseId);
          fd.set("contest", contest);
          fd.set("userIds", ids.join(","));
          start(async () => {
            const res = await saveTeamLineup(fd);
            setMsg(res.error || "Lineup saved. Slots follow this order.");
          });
        }}
        className="space-y-3"
      >
        <p className="text-sm text-slate-600">
          Click names in starter order. First four count for the team score.
        </p>
        <ol className="space-y-1">
          {ids.map((id, i) => {
            const s = students.find((x) => x.id === id);
            return (
              <li
                key={id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm"
              >
                <span>
                  <strong className="tabular-nums">{i + 1}.</strong>{" "}
                  {s?.name || id}{" "}
                  <span className="text-xs text-slate-500">
                    {i < 4 ? "starter" : "alternate"}
                  </span>
                </span>
                <button
                  type="button"
                  className="text-xs font-semibold text-rose-700"
                  onClick={() => toggle(id)}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          {students
            .filter((s) => !ids.includes(s.id))
            .map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggle(s.id)}
                className="lab-pill lab-pill-sm lab-pill-ghost"
              >
                + {s.name}
              </button>
            ))}
        </div>
        <button
          type="submit"
          disabled={pending}
          className="lab-pill lab-pill-solid disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save lineup"}
        </button>
        {msg ? <p className="text-sm text-slate-600">{msg}</p> : null}
      </form>
    </div>
  );
}
