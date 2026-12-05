"use client";

import { useState } from "react";

/**
 * Shared 1–5 star control (shortcuts library + problem wiki).
 */
export function StarRating({
  value,
  interactive,
  pending,
  onRate,
  size = "md",
  className = "",
}: {
  value: number;
  interactive?: boolean;
  pending?: boolean;
  onRate?: (n: number) => void;
  size?: "sm" | "md";
  className?: string;
}) {
  const [hover, setHover] = useState(0);
  const display = hover || value;
  const text = size === "sm" ? "text-sm" : "text-lg";

  return (
    <div
      className={`inline-flex items-center gap-0.5 ${pending ? "opacity-60" : ""} ${className}`}
      onMouseLeave={() => setHover(0)}
      role={interactive ? "radiogroup" : "img"}
      aria-label={
        value
          ? `Rated ${value} out of 5 stars`
          : interactive
            ? "Rate usefulness"
            : "No ratings yet"
      }
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= display;
        if (!interactive) {
          return (
            <span
              key={n}
              className={`${text} leading-none ${
                filled ? "text-amber-400" : "text-slate-200"
              }`}
              aria-hidden
            >
              ★
            </span>
          );
        }
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            disabled={pending}
            className={`${text} leading-none transition hover:scale-110 ${
              filled ? "text-amber-400" : "text-slate-300 hover:text-amber-300"
            }`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onClick={() => onRate?.(n)}
            title={`${n} star${n === 1 ? "" : "s"}`}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}
