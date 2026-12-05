"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { MathText } from "@/components/math/MathText";
import { markAnswerCorrect } from "@/lib/instructor-actions";
import type { MarkCorrectScope } from "@/lib/instructor-grade";

export type ReviewAnswer = {
  id: string;
  position: number;
  problemId: string;
  rawAnswer: string;
  isCorrect: boolean | null;
  isSkipped: boolean;
  voided: boolean;
  points: number;
  promptMd: string;
  topic: string;
  answerType: string;
  canonicalAnswer: string;
};

export type ReviewSession = {
  id: string;
  studentId: string;
  studentName: string;
  studentUsername: string;
  contest: string;
  mode: string;
  status: string;
  totalScore: number;
  maxPossible: number;
  correctCount: number;
  wrongCount: number;
  skipCount: number;
  submittedAt: string | null;
  startedAt: string;
  answers: ReviewAnswer[];
};

const CONTEST_LABEL: Record<string, string> = {
  NUMBER_SENSE: "Number Sense",
  CALCULATOR: "Calculator",
  MATHEMATICS: "Mathematics",
};

export function InstructorSessionReview({
  initial,
}: {
  initial: ReviewSession;
}) {
  const router = useRouter();
  const [session, setSession] = useState(initial);
  const [filter, setFilter] = useState<"ALL" | "WRONG" | "CORRECT" | "BLANK">(
    "ALL"
  );
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [modal, setModal] = useState<{
    answer: ReviewAnswer;
    scope: MarkCorrectScope;
  } | null>(null);

  const filtered = useMemo(() => {
    return session.answers.filter((a) => {
      if (filter === "ALL") return true;
      if (filter === "CORRECT") return a.isCorrect === true && !a.voided;
      if (filter === "WRONG")
        return (
          a.voided ||
          (a.isCorrect === false && !!(a.rawAnswer || "").trim())
        );
      if (filter === "BLANK")
        return !(a.rawAnswer || "").trim() && !a.voided;
      return true;
    });
  }, [session.answers, filter]);

  function openMark(answer: ReviewAnswer) {
    setErr(null);
    setMsg(null);
    setModal({ answer, scope: "this" });
  }

  function apply() {
    if (!modal) return;
    const { answer, scope } = modal;
    setErr(null);
    setMsg(null);
    startTransition(async () => {
      const res = await markAnswerCorrect({
        answerId: answer.id,
        scope,
        studentId: session.studentId,
        sessionId: session.id,
      });
      if (!res || !("ok" in res) || res.ok === false) {
        setErr(
          res && "error" in res
            ? String(res.error)
            : "Could not update grade"
        );
        return;
      }
      setMsg(res.message);
      setModal(null);
      // Optimistic: mark this answer correct in UI
      setSession((s) => ({
        ...s,
        answers: s.answers.map((a) =>
          a.id === answer.id ||
          (scope !== "this" &&
            a.problemId === answer.problemId &&
            scope === "same_answer" &&
            normalize(a.rawAnswer) === normalize(answer.rawAnswer))
            ? {
                ...a,
                isCorrect: true,
                isSkipped: false,
                voided: false,
              }
            : a
        ),
      }));
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            <Link
              href={`/instructor/students/${session.studentId}`}
              className="text-indigo-600 hover:underline"
            >
              ← {session.studentName}
            </Link>
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[color:var(--lab-ink)]">
            Session review
          </h1>
          <p className="text-sm text-slate-600">
            {CONTEST_LABEL[session.contest] || session.contest} · {session.mode}{" "}
            · {session.status}
            {session.submittedAt
              ? ` · submitted ${new Date(session.submittedAt).toLocaleString()}`
              : ` · started ${new Date(session.startedAt).toLocaleString()}`}
          </p>
          <p className="mt-1 text-sm text-slate-500">{session.studentUsername}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm">
          <div className="font-semibold text-[color:var(--lab-ink)]">
            Score{" "}
            <span className="tabular-nums">
              {session.totalScore}/{session.maxPossible}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {session.correctCount} correct · {session.wrongCount} wrong ·{" "}
            {session.skipCount} skip
          </div>
        </div>
      </div>

      {msg ? (
        <p className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-[#6ee7b7]">
          {msg}
        </p>
      ) : null}
      {err ? (
        <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-[#fb7185]">
          {err}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["ALL", "All"],
            ["WRONG", "Wrong"],
            ["CORRECT", "Correct"],
            ["BLANK", "Blank"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`lab-pill lab-pill-sm ${
              filter === k ? "lab-pill-solid" : "lab-pill-ghost"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="space-y-3">
        {filtered.map((a) => {
          const wrong =
            a.voided ||
            (a.isCorrect === false && !!(a.rawAnswer || "").trim());
          const correct = a.isCorrect === true && !a.voided;
          return (
            <li
              key={a.id}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold text-[color:var(--lab-ink)]">
                    #{a.position + 1}
                  </span>
                  <StatusBadge
                    correct={correct}
                    wrong={wrong}
                    blank={!(a.rawAnswer || "").trim() && !a.voided}
                    voided={a.voided}
                  />
                  {a.topic ? (
                    <span className="text-[11px] text-slate-400">{a.topic}</span>
                  ) : null}
                  <span className="text-[11px] text-slate-400">
                    {a.answerType}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs tabular-nums text-slate-500">
                    {a.points} pts
                  </span>
                  <Link
                    href={`/instructor/content/problems/${a.problemId}`}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Edit problem
                  </Link>
                  {wrong || a.isCorrect === false || a.voided ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => openMark(a)}
                      className="lab-pill lab-pill-sm lab-pill-solid disabled:opacity-50"
                    >
                      Mark correct…
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 text-sm text-slate-800">
                <MathText>{a.promptMd}</MathText>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-white/[0.04] px-3 py-2 text-sm">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Student answer
                  </p>
                  <p className="mt-0.5 font-mono text-slate-900">
                    {(a.rawAnswer || "").trim() || (
                      <span className="text-slate-400">— blank —</span>
                    )}
                    {a.voided ? (
                      <span className="ml-2 text-xs text-rose-600">voided</span>
                    ) : null}
                  </p>
                </div>
                <div className="rounded-lg bg-white/[0.04] px-3 py-2 text-sm">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Canonical
                  </p>
                  <p className="mt-0.5 font-mono text-slate-700">
                    {a.canonicalAnswer || "—"}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
        {!filtered.length ? (
          <li className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            No answers in this filter.
          </li>
        ) : null}
      </ul>

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#12121a] p-5 shadow-2xl"
            role="dialog"
            aria-labelledby="mark-correct-title"
          >
            <h2
              id="mark-correct-title"
              className="text-lg font-bold text-[color:var(--lab-ink)]"
            >
              Mark correct
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Student wrote{" "}
              <code className="rounded bg-white/10 px-1 font-mono text-[color:var(--lab-ink)]">
                {(modal.answer.rawAnswer || "").trim() || "(blank)"}
              </code>
              . Choose how far to apply this fix.
            </p>

            <div className="mt-4 space-y-2">
              <ScopeOption
                checked={modal.scope === "this"}
                onChange={() =>
                  setModal((m) => (m ? { ...m, scope: "this" } : m))
                }
                title="This attempt only"
                body="Mark this student’s answer correct and rescore this session."
              />
              <ScopeOption
                checked={modal.scope === "same_answer"}
                onChange={() =>
                  setModal((m) => (m ? { ...m, scope: "same_answer" } : m))
                }
                title="Everyone with the same answer"
                body="Mark all attempts on this problem with the same student text as correct."
              />
              <ScopeOption
                checked={modal.scope === "regrade_problem"}
                onChange={() =>
                  setModal((m) =>
                    m ? { ...m, scope: "regrade_problem" } : m
                  )
                }
                title="Update problem key + regrade all"
                body="Append this answer as an accepted form on the problem, then regrade every attempt on this problem."
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="lab-pill lab-pill-ghost"
                onClick={() => setModal(null)}
                disabled={pending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="lab-pill lab-pill-solid disabled:opacity-50"
                disabled={pending}
                onClick={() => apply()}
              >
                {pending ? "Applying…" : "Apply"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, "");
}

function StatusBadge({
  correct,
  wrong,
  blank,
  voided,
}: {
  correct: boolean;
  wrong: boolean;
  blank: boolean;
  voided: boolean;
}) {
  if (voided) {
    return (
      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-[#fb7185]">
        VOIDED
      </span>
    );
  }
  if (correct) {
    return (
      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[#6ee7b7]">
        CORRECT
      </span>
    );
  }
  if (wrong) {
    return (
      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-[#fb7185]">
        WRONG
      </span>
    );
  }
  if (blank) {
    return (
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[color:var(--lab-dim)]">
        BLANK
      </span>
    );
  }
  return (
    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-[#fcd34d]">
      UNGRADED
    </span>
  );
}

function ScopeOption({
  checked,
  onChange,
  title,
  body,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  body: string;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-xl border px-3 py-2.5 ${
        checked
          ? "border-emerald-400/40 bg-emerald-500/15"
          : "border-white/10 bg-white/[0.04] hover:bg-white/[0.06]"
      }`}
    >
      <input
        type="radio"
        className="mt-1"
        checked={checked}
        onChange={onChange}
      />
      <span>
        <span className="block text-sm font-semibold text-[color:var(--lab-ink)]">
          {title}
        </span>
        <span className="mt-0.5 block text-xs text-slate-600">{body}</span>
      </span>
    </label>
  );
}
