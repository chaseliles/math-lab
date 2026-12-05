type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_LIMIT = 30;

function prune(now: number) {
  if (buckets.size < 400) return;
  for (const [k, v] of buckets) {
    if (v.resetAt <= now) buckets.delete(k);
  }
}

/** Sliding fixed window. Returns remaining + retry-after when blocked. */
export function takeAiRateLimit(
  userId: string,
  action: string,
  limit = DEFAULT_LIMIT
): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  prune(now);
  const key = `${action}:${userId}`;
  const cur = buckets.get(key);
  if (!cur || cur.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true, remaining: limit - 1 };
  }
  if (cur.count >= limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)),
    };
  }
  cur.count += 1;
  return { ok: true, remaining: limit - cur.count };
}

export function aiRateLimitResponse(retryAfterSec: number) {
  return {
    error: `Too many AI requests. Try again in ${retryAfterSec}s.`,
    retryAfterSec,
  };
}
