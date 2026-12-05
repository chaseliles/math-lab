"use client";

type Props = {
  id: string;
  problemNumber: number;
  value: string;
  voided: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onVoid: () => void;
  onEnterNext?: () => void;
};

/**
 * Number Sense style: no backspace/delete/cut once characters exist;
 * only append; paste blocked; Void marks the item incorrect.
 * Format: N = ______
 */
export function NoEraseAnswerInput({
  id,
  problemNumber,
  value,
  voided,
  disabled,
  onChange,
  onVoid,
  onEnterNext,
}: Props) {
  return (
    <div className="flex w-[9.5rem] shrink-0 flex-col items-stretch gap-0.5 sm:w-[10.5rem]">
      <div className="flex items-baseline gap-1">
        <label
          htmlFor={id}
          className="shrink-0 font-serif text-sm font-bold tabular-nums text-stone-900"
        >
          {problemNumber}&nbsp;=
        </label>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled || voided}
          value={voided ? "" : value}
          placeholder={voided ? "void" : ""}
          aria-label={`Answer for problem ${problemNumber} (no erasures)`}
          className={`min-w-0 flex-1 border-b-2 bg-transparent px-0.5 py-0.5 font-mono text-sm outline-none ${
            voided
              ? "border-rose-400 text-rose-700 line-through opacity-70"
              : "border-stone-500 text-stone-900 focus:border-stone-800"
          }`}
          onChange={(e) => {
            if (voided || disabled) return;
            const next = e.target.value;
            if (next.length < value.length) return;
            if (!next.startsWith(value)) {
              if (value.length > 0) return;
            }
            onChange(next);
          }}
          onKeyDown={(e) => {
            if (voided || disabled) {
              e.preventDefault();
              return;
            }
            if (e.key === "Backspace" || e.key === "Delete") {
              e.preventDefault();
              return;
            }
            if (e.key === "Enter") {
              e.preventDefault();
              onEnterNext?.();
              return;
            }
            if ((e.ctrlKey || e.metaKey) && (e.key === "x" || e.key === "X")) {
              e.preventDefault();
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
          }}
          onCut={(e) => {
            e.preventDefault();
          }}
        />
      </div>
      {!voided && value.trim() ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onVoid}
          className="btn-live self-end text-[10px] font-semibold uppercase tracking-wide text-rose-700 hover:underline"
          title="Void this answer (counts as incorrect)"
        >
          Void
        </button>
      ) : null}
      {voided ? (
        <span className="self-end text-[10px] font-semibold uppercase text-rose-600">
          Voided
        </span>
      ) : null}
    </div>
  );
}
