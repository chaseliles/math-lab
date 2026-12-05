"use client";

import { installFetchBasePath } from "@/lib/patch-fetch";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { FeedbackChrome } from "@/components/feedback/FeedbackChrome";
import { ImportJobProvider } from "@/components/import/ImportJobProvider";
import { ImportNavIndicator } from "@/components/import/ImportNavIndicator";

installFetchBasePath();

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ImportJobProvider>
        <FeedbackChrome>
          <ImportNavIndicator />
          {children}
        </FeedbackChrome>
      </ImportJobProvider>
    </SessionProvider>
  );
}
