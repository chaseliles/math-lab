"use client";

import { useState } from "react";
import { MathText } from "@/components/math/MathText";
import {
  WikiRatingBar,
  type WikiRatingState,
} from "@/components/contest/WikiRatingBar";

/**
 * Expandable, non-AI tip sheet under a problem.
 * Stored as problem.wikiMd — zero API cost for students.
 * Includes the same 1–5 usefulness stars as Shortcuts.
 */
export function QuestionWiki({
  problemId,
  wikiMd: wikiMdProp,
  topic,
  wikiRating,
}: {
  problemId?: string;
  wikiMd?: string;
  topic?: string;
  wikiRating?: WikiRatingState;
}) {
  const [open, setOpen] = useState(false);
  const [wikiMd, setWikiMd] = useState(wikiMdProp || "");
  const content = (wikiMd || "").trim();

  if (!content) {
    return (
      <div className="rounded-xl border border-dashed border-white/15 bg-white/5 px-3 py-2 text-xs text-[color:var(--lab-dim,#c8c9ce)]">
        No how-to wiki for this question yet. Ask your coach to add one in Content
        studio.
        {topic ? ` (topic: ${topic})` : ""}
      </div>
    );
  }

  return (
    <div className="studio-well overflow-hidden !p-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="btn-live flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[color:var(--lab-faint,#9a9ba3)]">
            How-to wiki · this problem
          </p>
          <p className="text-sm font-medium text-[color:var(--lab-ink,#f3f5fb)]">
            Steps & tips for this question
          </p>
        </div>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-[color:var(--lab-ink,#f3f5fb)] transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        >
          ▾
        </span>
      </button>

      <div
        className={`ml-collapse ${open ? "ml-collapse-open" : "ml-collapse-closed"}`}
      >
        <div className="ml-collapse-inner">
          <div className="border-t border-white/10 px-4 py-3 text-sm text-[color:var(--lab-dim,#c8c9ce)]">
            <MathText className="text-sm">{content}</MathText>
            {problemId ? (
              <WikiRatingBar
                problemId={problemId}
                initial={wikiRating}
                variant="dark"
                onRewritten={(md) => setWikiMd(md)}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
