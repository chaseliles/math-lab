/**
 * Notification count bubble.
 * Use `placement="corner"` (default) for overlay on a relative parent.
 */
export function NavBadge({
  count,
  className = "",
  size = "sm",
  placement = "corner",
}: {
  count?: number | null;
  className?: string;
  size?: "sm" | "md";
  placement?: "corner" | "inline";
}) {
  const n = Number(count) || 0;
  if (n < 1) return null;
  const label = n > 99 ? "99+" : String(n);
  const pos =
    placement === "corner"
      ? "lab-badge lab-badge-corner"
      : "lab-badge";
  const dim = size === "md" ? " lab-badge-md" : "";

  return (
    <span
      className={`${pos}${dim} ${className}`.trim()}
      aria-label={`${n} pending`}
    >
      {label}
    </span>
  );
}
