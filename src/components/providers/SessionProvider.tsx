"use client";

import { SessionProvider as SP } from "next-auth/react";
import { withBasePath } from "@/lib/base-path";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  // Avoid re-hitting /api/auth/session on every tab focus (slow in dev, noisy in prod)
  return (
    <SP
      basePath={withBasePath("/api/auth")}
      refetchOnWindowFocus={false}
      refetchInterval={0}
    >
      {children}
    </SP>
  );
}
