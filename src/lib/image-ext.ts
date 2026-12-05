/** Allowed problem-image extensions (uploads are served from /public, so no HTML/SVG). */
const ALLOWED = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);

/** Returns a safe lowercase extension for an uploaded image, or null if not allowed. */
export function safeImageExt(fileName: string): string | null {
  const m = /\.[a-zA-Z0-9]+$/.exec(fileName || "");
  const ext = (m ? m[0] : ".png").toLowerCase();
  return ALLOWED.has(ext) ? ext : null;
}
