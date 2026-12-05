"use client";

import { useState } from "react";
import { MathText } from "@/components/math/MathText";
import { ApiCostButton } from "@/components/ai/ApiCostPanel";

type Msg = { role: "user" | "assistant"; content: string };

export function TutorPanel({
  problemId,
  problemPrompt,
  studentAttempt,
  defaultOpen = false,
  variant = "standalone",
  wikiRevealed = false,
  open: openControlled,
  onOpenChange,
  fillPanel = false,
}: {
  problemId: string;
  problemPrompt: string;
  studentAttempt?: string;
  defaultOpen?: boolean;
  /** embedded = docked under learn-mode wiki (no outer rounded card) */
  variant?: "standalone" | "embedded";
  /** When true, empty-state copy assumes wiki is already open above */
  wikiRevealed?: boolean;
  /** Controlled open (learn side panel) */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Expand chat to fill parent panel height */
  fillPanel?: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openUncontrolled, setOpenUncontrolled] = useState(defaultOpen);
  const controlled = openControlled !== undefined;
  const open = controlled ? openControlled : openUncontrolled;
  const setOpen = (next: boolean) => {
    if (!controlled) setOpenUncontrolled(next);
    onOpenChange?.(next);
  };
  const embedded = variant === "embedded";

  async function send(quick?: string) {
    const text = (quick ?? input).trim();
    if (!text || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    if (!quick) setInput("");
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId,
          problemPrompt,
          studentAttempt,
          messages: next,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tutor request failed");
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tutor failed");
    } finally {
      setLoading(false);
    }
  }

  const quickPrompts = embedded
    ? [
        "Expand on the wiki",
        "Where do I start?",
        "What concept is this?",
        "Check my approach",
      ]
    : ["Where do I start?", "What concept is this?", "Check my approach"];

  const emptyHint = embedded
    ? wikiRevealed
      ? "Stuck after the wiki? Ask the tutor to expand a step or name the concept."
      : "Prefer the free wiki first — it saves tokens. Tutor gives Socratic hints only."
    : "Prefer the free wiki first — it saves tokens.";

  return (
    <div
      className={
        embedded
          ? `relative flex min-h-0 flex-col overflow-hidden bg-transparent shadow-none ${
              fillPanel ? "h-full flex-1" : ""
            }`
          : "api-cost-panel hero-grid relative overflow-hidden rounded-2xl border border-white/10 shadow-xl shadow-indigo-950/40"
      }
      role="region"
      aria-label="AI Tutor"
    >
      {!embedded && (
        <>
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-teal-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-8 -left-8 h-36 w-36 rounded-full bg-indigo-500/20 blur-3xl" />
        </>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`btn-live relative z-10 flex w-full shrink-0 items-center justify-between gap-3 text-left ${
          embedded ? "px-3.5 py-2.5" : "px-5 py-4"
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
              Uses API tokens
            </p>
            {embedded ? (
              <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-200">
                Tutor
              </span>
            ) : null}
          </div>
          <p
            className={`font-bold text-white ${embedded ? "text-sm" : "text-base"}`}
          >
            {embedded ? (open ? "AI Tutor" : "Need more help?") : "AI Tutor"}
          </p>
          {!embedded || !open ? (
            <p className="mt-0.5 text-xs text-slate-400">
              {embedded
                ? "Expand on the wiki · Socratic hints"
                : "Socratic hints · LaTeX · no free answers"}
            </p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-indigo-200">
          {open ? (embedded ? "Back to wiki" : "Hide") : "Open"}
        </span>
      </button>

      {open && (
        <div
          className={`relative z-10 flex min-h-0 flex-col space-y-2.5 ${
            embedded
              ? fillPanel
                ? "flex-1 border-t border-white/10 bg-black/15 px-3 pb-3 pt-2.5"
                : "border-t border-white/10 bg-black/15 px-3 pb-3.5 pt-2.5"
              : "border-t border-white/10 px-4 pb-4 pt-3"
          }`}
        >
          <div className="flex shrink-0 flex-wrap gap-2">
            {quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void send(q)}
                className="btn-live api-chip disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <div
            className={`api-surface min-h-0 space-y-2.5 overflow-y-auto p-3 ${
              fillPanel
                ? "flex-1"
                : embedded
                  ? "max-h-[min(16rem,32vh)] min-h-[8rem]"
                  : "max-h-[min(28rem,50vh)] min-h-[14rem]"
            }`}
          >
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl px-3.5 py-2.5 text-sm ${
                  m.role === "user"
                    ? "ml-6 border border-indigo-400/25 bg-indigo-500/20 text-slate-100"
                    : "mr-4 border border-white/10 bg-white/5 text-slate-100"
                }`}
              >
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {m.role === "user" ? "You" : "Tutor"}
                </p>
                <MathText variant="dark">{m.content}</MathText>
              </div>
            ))}
            {!messages.length && (
              <div
                className={`flex flex-col items-center justify-center px-4 text-center ${
                  fillPanel ? "h-full min-h-[10rem]" : embedded ? "min-h-[6rem]" : "h-full min-h-[12rem]"
                }`}
              >
                <p className="text-sm font-medium text-slate-200">
                  Ask for a hint, concept name, or next step.
                </p>
                <p className="mt-1 text-xs text-slate-500">{emptyHint}</p>
              </div>
            )}
            {loading && (
              <p className="ml-pulse-soft text-center text-xs text-teal-300/80">
                Thinking…
              </p>
            )}
          </div>

          {error && (
            <p className="shrink-0 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex shrink-0 gap-2">
            <input
              className="api-input flex-1"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void send();
              }}
              placeholder={
                embedded ? "Ask to expand a wiki step…" : "Type a question…"
              }
              disabled={loading}
            />
            <ApiCostButton
              onClick={() => void send()}
              disabled={loading || !input.trim()}
            >
              {loading ? "…" : "Send"}
            </ApiCostButton>
          </div>
        </div>
      )}
    </div>
  );
}
