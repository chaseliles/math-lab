import { masteryBand, type MasteryBand } from "@/lib/performance-format";

const BAR_COLOR: Record<MasteryBand, string> = {
  low: "bg-rose-500",
  mid: "bg-amber-500",
  high: "bg-emerald-500",
  guru: "bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400",
};

const TEXT_COLOR: Record<MasteryBand, string> = {
  low: "text-rose-300",
  mid: "text-amber-200",
  high: "text-emerald-300",
  guru: "text-violet-200",
};

export function MasteryBar({
  accuracy,
  className = "",
}: {
  accuracy: number;
  className?: string;
}) {
  const band = masteryBand(accuracy);
  return (
    <div
      className={`h-2 overflow-hidden rounded-full bg-white/10 ${className}`}
    >
      <div
        className={`h-full rounded-full ${BAR_COLOR[band]}`}
        style={{ width: `${Math.min(100, Math.max(0, accuracy))}%` }}
      />
    </div>
  );
}

export function accuracyTextClass(accuracy: number): string {
  return TEXT_COLOR[masteryBand(accuracy)];
}
