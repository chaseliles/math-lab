"use client";

import { useState } from "react";
import { StartPracticeButton } from "@/components/contest/StartPracticeButton";
import { MEET_LEVELS, MEET_LEVEL_LABEL, seasonYears } from "@/lib/meets";

export function MockStartControls({
  contest,
  ready,
}: {
  contest: string;
  ready: boolean;
}) {
  const [year, setYear] = useState("");
  const [meet, setMeet] = useState("");
  const [includeUntagged, setIncludeUntagged] = useState(true);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#07070a] px-2 py-1 text-xs text-[var(--lab-ink,#f3f5fb)] outline-none"
        >
          <option value="">Any year</option>
          {seasonYears().map((y) => (
            <option key={y} value={String(y)}>
              {y}–{y + 1}
            </option>
          ))}
        </select>
        <select
          value={meet}
          onChange={(e) => setMeet(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#07070a] px-2 py-1 text-xs text-[var(--lab-ink,#f3f5fb)] outline-none"
        >
          <option value="">Any meet</option>
          {MEET_LEVELS.map((l) => (
            <option key={l} value={l}>
              {MEET_LEVEL_LABEL[l]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StartPracticeButton
          contest={contest}
          mode="CONTEST"
          label="Start full mock"
          sourceYear={year ? Number(year) : null}
          sourceMeet={meet || null}
          includeUntagged={includeUntagged}
          disabled={!ready}
          className="lab-pill lab-pill-solid shrink-0 disabled:opacity-50"
        />
        {!ready ? (
          <StartPracticeButton
            contest={contest}
            mode="CONTEST"
            label="Short scrimmage"
            scrimmage
            sourceYear={year ? Number(year) : null}
            sourceMeet={meet || null}
            includeUntagged={includeUntagged}
            className="lab-pill lab-pill-ghost shrink-0"
          />
        ) : null}
      </div>
      {year || meet ? (
        <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <input
            type="checkbox"
            checked={includeUntagged}
            onChange={(e) => setIncludeUntagged(e.target.checked)}
          />
          Include untagged items (no year/meet on the problem)
        </label>
      ) : null}
      {!ready ? (
        <p className="text-[11px] text-amber-100">
          Full mock is blocked until the published bank is complete. Use a
          short scrimmage for now.
        </p>
      ) : null}
    </div>
  );
}
