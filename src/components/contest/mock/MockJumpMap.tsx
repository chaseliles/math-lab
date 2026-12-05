"use client";

type Props = {
  count: number;
  answers: Record<string, string>;
  voided: Record<string, boolean>;
  problemIds: string[];
  activeIndex: number;
  onJump: (index: number) => void;
  /** exam chrome sits on dark bar */
  variant?: "dark" | "light";
};

export function MockJumpMap({
  count,
  answers,
  voided,
  problemIds,
  activeIndex,
  onJump,
  variant = "dark",
}: Props) {
  const dark = variant === "dark";

  return (
    <div className="flex max-h-28 flex-wrap content-start gap-0.5 overflow-y-auto">
      {Array.from({ length: count }, (_, i) => {
        const id = problemIds[i];
        const filled = !!(answers[id] || "").trim() || !!voided[id];
        const active = i === activeIndex;
        return (
          <button
            key={id || i}
            type="button"
            onClick={() => onJump(i)}
            className={`btn-live min-w-[1.4rem] rounded px-0.5 py-0.5 text-[10px] font-bold tabular-nums ${
              active
                ? dark
                  ? "bg-amber-200 text-slate-900"
                  : "bg-slate-900 text-white"
                : voided[id]
                  ? "bg-rose-500/35 text-rose-100"
                  : filled
                    ? dark
                      ? "bg-emerald-500/30 text-emerald-100"
                      : "bg-emerald-200/90 text-emerald-900"
                    : dark
                      ? "bg-white/8 text-white/55 hover:bg-white/15 hover:text-white/80"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}
