"use client";

import {
  SeasonCalendar,
  SeasonEventList,
  type SeasonCalEvent,
} from "@/components/season/SeasonCalendar";
import { useState } from "react";

export function ClassworkCalendar({ events }: { events: SeasonCalEvent[] }) {
  const [view, setView] = useState<"month" | "list">("month");

  return (
    <div className="space-y-3">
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
      </div>
      {view === "month" ? (
        <SeasonCalendar events={events} />
      ) : (
        <SeasonEventList events={events} />
      )}
    </div>
  );
}
