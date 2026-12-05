"use client";

import { useEffect } from "react";

/**
 * Number Sense meet rules, enforced only during a live NS mock:
 * no copy/paste, no selecting the stem to screenshot-notes, warn on leave.
 */
export function NsExamLock({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active) return;
    document.documentElement.classList.add("ml-ns-lock");
    const block = (e: Event) => {
      e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ["c", "C", "v", "V", "x", "X", "a", "A"].includes(e.key)) {
        e.preventDefault();
      }
    };
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("copy", block, true);
    document.addEventListener("cut", block, true);
    document.addEventListener("paste", block, true);
    document.addEventListener("contextmenu", block, true);
    document.addEventListener("keydown", keys, true);
    window.addEventListener("beforeunload", leave);
    return () => {
      document.documentElement.classList.remove("ml-ns-lock");
      document.removeEventListener("copy", block, true);
      document.removeEventListener("cut", block, true);
      document.removeEventListener("paste", block, true);
      document.removeEventListener("contextmenu", block, true);
      document.removeEventListener("keydown", keys, true);
      window.removeEventListener("beforeunload", leave);
    };
  }, [active]);
  return null;
}
