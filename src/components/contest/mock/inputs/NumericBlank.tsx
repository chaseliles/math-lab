"use client";

type Props = {
  id: string;
  problemNumber: number;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onEnterNext?: () => void;
  placeholder?: string;
};

/** Format: N = ______ (right-side answer blank) */
export function NumericBlank({
  id,
  problemNumber,
  value,
  disabled,
  onChange,
  onEnterNext,
  placeholder = "",
}: Props) {
  return (
    <div className="flex w-[9.5rem] shrink-0 items-baseline gap-1 sm:w-[10.5rem]">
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
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        aria-label={`Answer for problem ${problemNumber}`}
        className="min-w-0 flex-1 border-b-2 border-stone-500 bg-transparent px-0.5 py-0.5 font-mono text-sm text-stone-900 outline-none focus:border-stone-800 disabled:opacity-60"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnterNext?.();
          }
        }}
      />
    </div>
  );
}
