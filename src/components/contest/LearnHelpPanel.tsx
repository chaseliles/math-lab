"use client";

import { useEffect, useState } from "react";
import { MathText } from "@/components/math/MathText";
import { TutorPanel } from "@/components/ai/TutorPanel";
import {
  WikiRatingBar,
  type WikiRatingState,
} from "@/components/contest/WikiRatingBar";

/**
 * Learn-mode right rail: compact wiki (blurred until revealed). Opening the
 * AI tutor hides the wiki and fills the panel.
 */
export function LearnHelpPanel({
  problemId,
  problemPrompt,
  studentAttempt,
  wikiMd: wikiMdProp,
  topic,
  allowTutor,
  wikiRating,
}: {
  problemId: string;
  problemPrompt: string;
  studentAttempt?: string;
  wikiMd?: string;
  topic?: string;
  allowTutor: boolean;
  wikiRating?: WikiRatingState;
}) {
  const [revealed, setRevealed] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [wikiMd, setWikiMd] = useState(wikiMdProp || "");
  const content = (wikiMd || "").trim();

  useEffect(() => {
    setRevealed(false);
    setTutorOpen(false);
    setWikiMd(wikiMdProp || "");
  }, [problemId, wikiMdProp]);

  return (
    <aside
      className="api-cost-panel hero-grid relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 shadow-xl shadow-indigo-950/40 lg:sticky lg:top-3 lg:h-[calc(100vh-5.5rem)] lg:max-h-[calc(100vh-5.5rem)] lg:min-h-[min(32rem,calc(100vh-5.5rem))]"
      aria-label="Problem help"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-teal-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-52 w-52 rounded-full bg-indigo-500/25 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-40 w-40 -translate-x-1/2 rounded-full bg-violet-500/10 blur-3xl" />

      {/* Wiki — fills remaining panel height; hidden while tutor is full-panel */}
      {!tutorOpen ? (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pb-1.5 pt-3">
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight text-white">
                How-to wiki
                {topic ? (
                  <span className="ml-1.5 text-xs font-medium text-slate-400">
                    · {topic}
                  </span>
                ) : null}
              </p>
            </div>
            {content && revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(false)}
                className="btn-live shrink-0 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
              >
                Hide
              </button>
            ) : null}
          </div>

          <div className="relative mx-3 mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/20">
            {!content ? (
              <div className="flex h-full min-h-[10rem] flex-1 items-center justify-center px-4 py-5 text-center">
                <p className="text-xs leading-relaxed text-slate-400">
                  No wiki for this question yet.
                  {allowTutor
                    ? " Open the tutor below for a hint."
                    : " Ask your coach to add one."}
                </p>
              </div>
            ) : (
              <>
                <div
                  className={`flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 py-3 text-sm transition-[filter] duration-300 ${
                    revealed ? "" : "select-none blur-[7px] sm:blur-[8px]"
                  }`}
                  aria-hidden={!revealed}
                >
                  <MathText variant="dark" className="text-sm text-slate-200">
                    {content}
                  </MathText>
                  {revealed ? (
                    <div className="mt-auto border-t border-white/10 pt-2">
                      <WikiRatingBar
                        problemId={problemId}
                        initial={wikiRating}
                        variant="dark"
                        onRewritten={(md) => {
                          setWikiMd(md);
                          setRevealed(true);
                        }}
                      />
                    </div>
                  ) : null}
                </div>

                {!revealed ? (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-gradient-to-b from-slate-950/35 via-slate-950/55 to-slate-950/70 px-4 text-center">
                    <p className="max-w-[15rem] text-xs font-medium leading-relaxed text-slate-300">
                      Try first — reveal tips when you need a nudge.
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="btn-live rounded-xl border border-teal-400/40 bg-teal-500/20 px-3.5 py-2 text-sm font-bold text-teal-50 shadow-lg shadow-teal-950/30 backdrop-blur-sm hover:bg-teal-500/30"
                    >
                      Reveal wiki
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}

      {allowTutor ? (
        <div
          className={`relative z-10 flex min-h-0 flex-col ${
            tutorOpen ? "flex-1" : "shrink-0"
          }`}
        >
          {!tutorOpen ? (
            <div
              className="mx-4 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
              aria-hidden
            />
          ) : null}
          <TutorPanel
            key={problemId}
            problemId={problemId}
            problemPrompt={problemPrompt}
            studentAttempt={studentAttempt}
            variant="embedded"
            wikiRevealed={revealed && !!content}
            open={tutorOpen}
            onOpenChange={setTutorOpen}
            fillPanel={tutorOpen}
          />
        </div>
      ) : (
        <div className="relative z-10 h-2 shrink-0" />
      )}
    </aside>
  );
}
