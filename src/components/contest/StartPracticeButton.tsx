"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartPracticeButton({
  contest,
  mode,
  topic,
  problemCount,
  label,
  className,
  assignmentId,
  sourceYear,
  sourceMeet,
  scrimmage,
  includeUntagged,
  disabled,
}: {
  contest: string;
  mode: "LEARN" | "DRILL" | "SPEED" | "CONTEST";
  topic?: string;
  problemCount?: number;
  label: string;
  className?: string;
  assignmentId?: string;
  sourceYear?: number | null;
  sourceMeet?: string | null;
  scrimmage?: boolean;
  includeUntagged?: boolean;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contest,
          mode,
          topic,
          problemCount,
          assignmentId,
          sourceYear: sourceYear || undefined,
          sourceMeet: sourceMeet || undefined,
          scrimmage: scrimmage || undefined,
          includeUntagged: includeUntagged || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start");
      router.push(data.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={() => void start()}
        disabled={loading || disabled}
        className={
          className
            ? `btn-live ${className}`
            : "lab-pill lab-pill-solid disabled:opacity-50"
        }
      >
        {loading ? "Starting…" : label}
      </button>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
