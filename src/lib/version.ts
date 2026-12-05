/**
 * Product version — keep below 1.0 until you call a public launch.
 * Bump APP_VERSION + CHANGE_SUMMARY when shipping meaningful work.
 *
 * Scheme: 0.MINOR.PATCH (pre-release)
 *   - MINOR: features (import, multi-coach, student home, …)
 *   - PATCH: fixes / polish
 */

export const APP_VERSION = "0.4.0";

/** Short label for footer (not "v1") */
export const APP_VERSION_LABEL = "pre-release";

/** ISO date of this version stamp (YYYY-MM-DD) */
export const APP_VERSION_DATE = "2026-07-27";

/**
 * One-line “what’s new” for the footer tooltip / expanded note.
 * Update when you bump APP_VERSION.
 */
export const APP_CHANGE_SUMMARY =
  "Multi-coach courses · smarter import · progress as student home · money $ math · mock bank clarity";

export function appVersionDisplay(): string {
  return `v${APP_VERSION}`;
}

export function appVersionFooterLine(): string {
  return `Math Lab ${appVersionDisplay()} · ${APP_VERSION_LABEL}`;
}
