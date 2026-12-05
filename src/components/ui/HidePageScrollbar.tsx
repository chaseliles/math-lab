"use client";

import { useEffect } from "react";

/**
 * Hides the document scrollbar while mounted (scroll still works).
 * Use on dense landing pages where the bar is a visual distraction.
 */
export function HidePageScrollbar() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("ml-hide-page-scrollbar");
    return () => {
      root.classList.remove("ml-hide-page-scrollbar");
    };
  }, []);

  return null;
}
