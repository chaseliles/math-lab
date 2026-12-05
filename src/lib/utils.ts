export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function joinCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Safe in-app return path for "back" links (blocks open redirects).
 * Allows `/instructor/...` and `/app/...` only; optional `#hash`.
 */
export function safeReturnPath(
  raw: string | null | undefined,
  fallback = "/instructor/content"
): string {
  if (!raw) return fallback;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  const path = decoded.trim();
  if (!path.startsWith("/")) return fallback;
  if (path.startsWith("//")) return fallback;
  if (path.includes("://")) return fallback;
  if (
    !path.startsWith("/instructor") &&
    !path.startsWith("/app") &&
    !path.startsWith("/admin")
  ) {
    return fallback;
  }
  // Cap length; allow hash fragment
  if (path.length > 500) return fallback;
  return path;
}

/** Build problem editor URL with optional return path (scroll/hash preserved). */
export function problemEditorHref(
  problemId: string,
  returnTo?: string | null
): string {
  const base = `/instructor/content/problems/${problemId}`;
  if (!returnTo) return base;
  const safe = safeReturnPath(returnTo, "");
  if (!safe) return base;
  return `${base}?returnTo=${encodeURIComponent(safe)}`;
}
