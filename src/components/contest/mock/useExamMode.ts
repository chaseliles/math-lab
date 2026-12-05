"use client";

import { useEffect } from "react";

/** Hide app nav and switch shell to dark exam room while mounted. */
export function useExamMode(active = true) {
  useEffect(() => {
    if (!active) return;
    document.documentElement.classList.add("ml-exam-mode");
    document.body.classList.add("ml-exam-mode");
    return () => {
      document.documentElement.classList.remove("ml-exam-mode");
      document.body.classList.remove("ml-exam-mode");
    };
  }, [active]);
}
