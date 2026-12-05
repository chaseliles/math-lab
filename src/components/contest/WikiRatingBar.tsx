"use client";

import { useEffect, useState, useTransition } from "react";
import { StarRating } from "@/components/ui/StarRating";
import { rateWiki } from "@/lib/wiki-actions";

export type WikiRatingState = {
  avgStars: number;
  ratingCount: number;
  myStars: number | null;
};

/**
 * Compact usefulness stars for a problem how-to wiki (same control as Shortcuts).
 * Low ratings (1–2★) trigger an automatic rewrite server-side.
 */
export function WikiRatingBar({
  problemId,
  initial,
  variant = "dark",
  onRewritten,
}: {
  problemId: string;
  initial?: WikiRatingState;
  variant?: "dark" | "light";
  onRewritten?: (wikiMd: string) => void;
}) {
  const [avgStars, setAvgStars] = useState(initial?.avgStars ?? 0);
  const [ratingCount, setRatingCount] = useState(initial?.ratingCount ?? 0);
  const [myStars, setMyStars] = useState<number | null>(
    initial?.myStars ?? null
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setAvgStars(initial?.avgStars ?? 0);
    setRatingCount(initial?.ratingCount ?? 0);
    setMyStars(initial?.myStars ?? null);
    setMsg(null);
    setError(null);
  }, [problemId, initial?.avgStars, initial?.ratingCount, initial?.myStars]);

  const muted = variant === "dark" ? "text-slate-400" : "text-slate-500";
  const note =
    variant === "dark" ? "text-teal-200/90" : "text-teal-800";

  function onRate(stars: number) {
    setError(null);
    setMsg(null);
    const prevMine = myStars;
    let count = ratingCount;
    let sum = avgStars * ratingCount;
    if (prevMine == null) {
      count += 1;
      sum += stars;
    } else {
      sum = sum - prevMine + stars;
    }
    const avg = count > 0 ? sum / count : 0;
    setMyStars(stars);
    setRatingCount(count);
    setAvgStars(Math.round(avg * 10) / 10);

    startTransition(async () => {
      const res = await rateWiki(problemId, stars);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAvgStars(res.avgStars);
      setRatingCount(res.ratingCount);
      setMyStars(res.rewritten ? null : res.stars);
      if (res.rewritten && res.wikiMd) {
        setMsg("Thanks — we rewrote this wiki from your feedback.");
        onRewritten?.(res.wikiMd);
      }
    });
  }

  return (
    <div className="mt-2 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-[10px] font-semibold uppercase tracking-wider ${muted}`}>
          Useful?
        </span>
        <StarRating
          value={myStars ?? Math.round(avgStars)}
          interactive
          pending={pending}
          onRate={onRate}
          size="sm"
        />
        <span className={`text-[11px] tabular-nums ${muted}`}>
          {ratingCount
            ? `${avgStars.toFixed(1)} (${ratingCount})`
            : myStars
              ? "Your rating"
              : "Rate this wiki"}
        </span>
      </div>
      {msg ? <p className={`text-[11px] font-medium ${note}`}>{msg}</p> : null}
      {error ? (
        <p className="text-[11px] font-medium text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
