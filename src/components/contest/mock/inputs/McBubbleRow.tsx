"use client";

import { MathText } from "@/components/math/MathText";

type Choice = { id: string; label: string };

type Props = {
  name: string;
  choices: Choice[];
  value: string;
  disabled?: boolean;
  onChange: (id: string) => void;
};

/**
 * Mathematics contest style: A–E choices horizontal under the stem
 * (wraps to a second line when needed).
 */
export function McBubbleRow({
  name,
  choices,
  value,
  disabled,
  onChange,
}: Props) {
  return (
    <div
      className="mt-3 flex flex-wrap items-start gap-x-4 gap-y-2"
      role="radiogroup"
      aria-label="Answer choices A through E"
    >
      {choices.map((c) => {
        const selected = value === c.id;
        return (
          <label
            key={c.id}
            className={`inline-flex max-w-full min-w-[6.5rem] flex-1 cursor-pointer items-start gap-1.5 rounded px-1 py-0.5 text-sm sm:min-w-[8rem] sm:flex-none sm:max-w-[48%] lg:max-w-[30%] ${
              selected ? "bg-stone-900/[0.06]" : "hover:bg-stone-900/[0.03]"
            } ${disabled ? "pointer-events-none opacity-60" : ""}`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                selected
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-500 text-stone-700"
              }`}
              aria-hidden
            >
              {c.id}
            </span>
            <input
              type="radio"
              name={name}
              value={c.id}
              className="sr-only"
              checked={selected}
              disabled={disabled}
              onChange={() => onChange(c.id)}
            />
            <MathText className="min-w-0 text-[13px] leading-snug text-stone-900 sm:text-[14px]">
              {c.label}
            </MathText>
          </label>
        );
      })}
    </div>
  );
}
