/**
 * Bridge between Product Tour cards and the main AppNav.
 * Tour dispatches; NavMenu listens and flashes / expands menus.
 */

export const TOUR_NAV_HIGHLIGHT_EVENT = "ml-tour-nav-highlight";

export type TourNavHighlightDetail = {
  /** Top-level dropdown label to open (e.g. "Train", "Classroom") */
  dropdown?: string;
  /** href of the nav link or dropdown item to flash */
  href?: string;
  /** Optional data-nav-id for special chrome (e.g. student-view toggle) */
  navId?: string;
  /** How long to keep the flash (ms) */
  durationMs?: number;
};

export function highlightTourNav(detail: TourNavHighlightDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(TOUR_NAV_HIGHLIGHT_EVENT, {
      detail: {
        durationMs: 2800,
        ...detail,
      } satisfies TourNavHighlightDetail,
    })
  );
}
