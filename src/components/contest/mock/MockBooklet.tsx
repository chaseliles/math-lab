"use client";

import { MathText } from "@/components/math/MathText";
import type { MockAssemblyMeta } from "@/lib/mock-assembly";
import { McBubbleRow } from "./inputs/McBubbleRow";
import { NoEraseAnswerInput } from "./inputs/NoEraseAnswerInput";
import { NumericBlank } from "./inputs/NumericBlank";

export type MockProblem = {
  id: string;
  position: number;
  promptMd: string;
  answerType: string;
  choices?: { id: string; label: string }[];
  topic?: string;
  imageUrls?: string[];
  wikiMd?: string;
};

type Props = {
  contest: string;
  problems: MockProblem[];
  answers: Record<string, string>;
  voided: Record<string, boolean>;
  sections?: MockAssemblyMeta["sections"];
  disabled?: boolean;
  review?: boolean;
  feedback?: Record<
    string,
    { correct: boolean; points: number; solutionMd?: string }
  >;
  onAnswer: (problemId: string, raw: string) => void;
  onVoid: (problemId: string) => void;
  onFocusIndex: (index: number) => void;
};

function sectionForIndex(
  contest: string,
  index: number,
  sections?: MockAssemblyMeta["sections"]
): string | null {
  if (contest !== "CALCULATOR" || !sections?.length) return null;
  let cursor = 0;
  for (const s of sections) {
    if (index < cursor + s.count) return s.label;
    cursor += s.count;
  }
  return null;
}

function sectionHeaderAt(
  contest: string,
  index: number,
  sections?: MockAssemblyMeta["sections"]
): string | null {
  if (contest !== "CALCULATOR" || !sections?.length) return null;
  let cursor = 0;
  for (const s of sections) {
    if (index === cursor) {
      const end = cursor + s.count;
      const range = s.count > 1 ? `${cursor + 1}–${end}` : `${cursor + 1}`;
      return `${s.label} · ${range}`;
    }
    cursor += s.count;
  }
  return null;
}

function goNext(
  problems: MockProblem[],
  i: number,
  onFocusIndex: (index: number) => void
) {
  const next = document.getElementById(`ans-${problems[i + 1]?.id}`);
  next?.focus();
  onFocusIndex(Math.min(i + 1, problems.length - 1));
}

function ProblemImages({ urls }: { urls?: string[] }) {
  if (!urls?.length) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {urls.map((url) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt=""
          className="max-h-40 max-w-full rounded border border-stone-200 bg-white object-contain"
        />
      ))}
    </div>
  );
}

function ReviewExtras({
  p,
  fb,
  contest,
  index,
  sections,
}: {
  p: MockProblem;
  fb?: { correct: boolean; points: number; solutionMd?: string };
  contest: string;
  index: number;
  sections?: MockAssemblyMeta["sections"];
}) {
  return (
    <div className="mt-2 space-y-1 text-sm">
      {fb?.solutionMd ? (
        <div className="rounded border border-stone-200 bg-stone-50 p-2 text-xs">
          <p className="mb-0.5 font-semibold text-stone-600">Solution</p>
          <MathText>{fb.solutionMd}</MathText>
        </div>
      ) : null}
      {p.topic ? (
        <p className="text-[10px] uppercase tracking-wide text-stone-400">
          {p.topic}
          {sectionForIndex(contest, index, sections)
            ? ` · ${sectionForIndex(contest, index, sections)}`
            : ""}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Mathematics: numbered stem + A–E choices under the problem (standard contest answer-sheet form).
 */
function MathProblemRow({
  p,
  n,
  i,
  answers,
  review,
  feedback,
  disabled,
  onAnswer,
  onFocusIndex,
  contest,
  sections,
}: {
  p: MockProblem;
  n: number;
  i: number;
  answers: Record<string, string>;
  review?: boolean;
  feedback?: Props["feedback"];
  disabled?: boolean;
  onAnswer: Props["onAnswer"];
  onFocusIndex: Props["onFocusIndex"];
  contest: string;
  sections?: MockAssemblyMeta["sections"];
}) {
  const fb = feedback?.[p.id];
  const hasChoices = !!p.choices?.length;

  return (
    <div
      id={`mock-q-${n}`}
      className="break-inside-avoid border-b border-stone-200 py-3.5"
      onFocusCapture={() => onFocusIndex(i)}
    >
      <div className="flex gap-2 sm:gap-3">
        <span className="w-7 shrink-0 pt-0.5 text-right font-serif text-sm font-bold tabular-nums text-stone-900">
          {n}.
        </span>
        <div className="min-w-0 flex-1">
          <ProblemImages urls={p.imageUrls} />
          <MathText className="text-[15px] leading-relaxed text-stone-900">
            {p.promptMd}
          </MathText>

          {!review && hasChoices ? (
            <McBubbleRow
              name={`mock-${p.id}`}
              choices={p.choices!}
              value={answers[p.id] || ""}
              disabled={disabled}
              onChange={(id) => onAnswer(p.id, id)}
            />
          ) : null}

          {/* Non-MC math rare: still put a blank under the stem */}
          {!review && !hasChoices ? (
            <div className="mt-3 max-w-xs">
              <NumericBlank
                id={`ans-${p.id}`}
                problemNumber={n}
                value={answers[p.id] || ""}
                disabled={disabled}
                onChange={(v) => onAnswer(p.id, v)}
              />
            </div>
          ) : null}

          {review ? (
            <div className="mt-3 space-y-2">
              {hasChoices ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-stone-800">
                  {p.choices!.map((c) => {
                    const picked = answers[p.id] === c.id;
                    return (
                      <li
                        key={c.id}
                        className={`inline-flex max-w-full items-start gap-1.5 ${
                          picked ? "font-semibold text-stone-900" : ""
                        }`}
                      >
                        <span className="font-semibold text-stone-600">
                          ({c.id})
                        </span>
                        <MathText className="min-w-0">{c.label}</MathText>
                        {picked ? (
                          <span
                            className={`ml-1 shrink-0 text-xs ${
                              fb?.correct ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {fb?.correct ? "✓" : "✗"}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="font-mono text-sm">
                  {n} = {answers[p.id]?.trim() || "—"}
                </p>
              )}
              {fb ? (
                <p
                  className={`text-xs font-semibold ${
                    fb.correct
                      ? "text-emerald-700"
                      : answers[p.id]
                        ? "text-rose-700"
                        : "text-stone-400"
                  }`}
                >
                  {fb.correct
                    ? `Correct (+${fb.points})`
                    : answers[p.id]
                      ? `Incorrect (${fb.points})`
                      : "Blank"}
                </p>
              ) : null}
              <ReviewExtras
                p={p}
                fb={fb}
                contest={contest}
                index={i}
                sections={sections}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Number Sense / Calculator: stem left, "N = ____" blank bottom-right.
 */
function BlankProblemRow({
  p,
  n,
  i,
  contest,
  answers,
  voided,
  review,
  feedback,
  disabled,
  isNoErase,
  sections,
  problems,
  onAnswer,
  onVoid,
  onFocusIndex,
}: {
  p: MockProblem;
  n: number;
  i: number;
  contest: string;
  answers: Record<string, string>;
  voided: Record<string, boolean>;
  review?: boolean;
  feedback?: Props["feedback"];
  disabled?: boolean;
  isNoErase: boolean;
  sections?: MockAssemblyMeta["sections"];
  problems: MockProblem[];
  onAnswer: Props["onAnswer"];
  onVoid: Props["onVoid"];
  onFocusIndex: Props["onFocusIndex"];
}) {
  const fb = feedback?.[p.id];
  const header = sectionHeaderAt(contest, i, sections);
  const dense = contest === "NUMBER_SENSE";

  const answerControl = !review ? (
    isNoErase ? (
      <NoEraseAnswerInput
        id={`ans-${p.id}`}
        problemNumber={n}
        value={answers[p.id] || ""}
        voided={!!voided[p.id]}
        disabled={disabled}
        onChange={(v) => onAnswer(p.id, v)}
        onVoid={() => onVoid(p.id)}
        onEnterNext={() => goNext(problems, i, onFocusIndex)}
      />
    ) : (
      <NumericBlank
        id={`ans-${p.id}`}
        problemNumber={n}
        value={answers[p.id] || ""}
        disabled={disabled}
        onChange={(v) => onAnswer(p.id, v)}
        onEnterNext={() => goNext(problems, i, onFocusIndex)}
      />
    )
  ) : (
    <div className="w-[9.5rem] shrink-0 text-right sm:w-[10.5rem]">
      <p className="font-mono text-sm font-semibold text-stone-900">
        <span className="font-serif font-bold">{n}&nbsp;= </span>
        {voided[p.id] ? "(voided)" : answers[p.id]?.trim() || "—"}
      </p>
      {fb ? (
        <p
          className={`text-[11px] font-semibold ${
            fb.correct
              ? "text-emerald-700"
              : answers[p.id] || voided[p.id]
                ? "text-rose-700"
                : "text-stone-400"
          }`}
        >
          {fb.correct
            ? `✓ +${fb.points}`
            : answers[p.id] || voided[p.id]
              ? `✗ ${fb.points}`
              : "blank"}
        </p>
      ) : null}
    </div>
  );

  return (
    <div
      id={`mock-q-${n}`}
      className={`break-inside-avoid border-b border-stone-200 py-2.5 ${
        dense ? "" : "py-3.5"
      }`}
      onFocusCapture={() => onFocusIndex(i)}
    >
      {header ? (
        <div className="mb-3 mt-1 border-y-2 border-stone-800 py-1.5 text-center text-xs font-bold uppercase tracking-[0.14em] text-stone-900">
          {header}
        </div>
      ) : null}

      <div className="flex items-end gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <ProblemImages urls={p.imageUrls} />
          <MathText
            className={`text-stone-900 ${
              dense
                ? "text-[13px] leading-snug"
                : "text-[15px] leading-relaxed"
            }`}
          >
            {p.promptMd}
          </MathText>
          {review ? (
            <ReviewExtras
              p={p}
              fb={fb}
              contest={contest}
              index={i}
              sections={sections}
            />
          ) : null}
        </div>
        <div className="shrink-0 self-end pb-0.5">{answerControl}</div>
      </div>
    </div>
  );
}

export function MockBooklet({
  contest,
  problems,
  answers,
  voided,
  sections,
  disabled,
  review,
  feedback,
  onAnswer,
  onVoid,
  onFocusIndex,
}: Props) {
  const isNs = contest === "NUMBER_SENSE";
  const isMath = contest === "MATHEMATICS";
  const dense = isNs;

  return (
    <div
      className={`mock-booklet ml-exam-paper rounded-sm ${
        dense
          ? "px-4 py-5 sm:px-6 sm:py-7 md:px-8"
          : "px-5 py-6 sm:px-8 sm:py-8 md:px-10"
      }`}
    >
      <div
        className={
          dense
            ? "columns-1 gap-x-6 md:columns-2 [column-fill:_balance]"
            : "space-y-0"
        }
      >
        {problems.map((p, i) => {
          const n = i + 1;

          if (isMath) {
            return (
              <MathProblemRow
                key={p.id}
                p={p}
                n={n}
                i={i}
                answers={answers}
                review={review}
                feedback={feedback}
                disabled={disabled}
                onAnswer={onAnswer}
                onFocusIndex={onFocusIndex}
                contest={contest}
                sections={sections}
              />
            );
          }

          return (
            <BlankProblemRow
              key={p.id}
              p={p}
              n={n}
              i={i}
              contest={contest}
              answers={answers}
              voided={voided}
              review={review}
              feedback={feedback}
              disabled={disabled}
              isNoErase={isNs}
              sections={sections}
              problems={problems}
              onAnswer={onAnswer}
              onVoid={onVoid}
              onFocusIndex={onFocusIndex}
            />
          );
        })}
      </div>
    </div>
  );
}
