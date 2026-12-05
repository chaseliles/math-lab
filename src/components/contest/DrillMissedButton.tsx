"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DrillMissedButton({
  contest,
  problemIds,
  className,
}: {
  contest: string;
  problemIds: string[];
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!problemIds.length || !contest) return null;

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await fetch("/api/sessions/start", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contest,
                mode: "DRILL",
                fixedProblemIds: problemIds,
                problemCount: problemIds.length,
              }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Could not start");
            router.push(data.redirect);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Failed");
            setBusy(false);
          }
        }}
        className={
          className ||
          "btn-live rounded-xl bg-white px-4 py-2 text-sm font-bold text-slate-900 shadow hover:bg-slate-100 disabled:opacity-50"
        }
      >
        {busy ? "Starting…" : `Drill what I missed (${problemIds.length})`}
      </button>
      {error ? <p className="mt-1 text-xs text-rose-300">{error}</p> : null}
    </div>
  );
}
