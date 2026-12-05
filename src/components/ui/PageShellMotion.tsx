"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Remounts on route change so Folio birth plays on every instructor page. */
export function PageShellMotion({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const path = usePathname();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [path]);
  return (
    <div
      key={path}
      className={cn(
        "t-stagger space-y-4 ml-page-in sm:space-y-5",
        shown && "is-shown",
        className
      )}
    >
      {children}
    </div>
  );
}
