"use client";

import { BASE_PATH, withBasePath } from "@/lib/base-path";

export function installFetchBasePath() {
  if (typeof window === "undefined") return;
  const w = window as Window & { __mlFetchPatched?: boolean };
  if (w.__mlFetchPatched || !BASE_PATH) return;
  w.__mlFetchPatched = true;

  const orig = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    return orig(prefixInput(input), init);
  };
}

function prefixInput(input: RequestInfo | URL): RequestInfo | URL {
  if (typeof input === "string") {
    if (input.startsWith("/") && !input.startsWith("//")) {
      return withBasePath(input);
    }
    return input;
  }
  if (input instanceof URL) {
    if (input.origin === window.location.origin) {
      input.pathname = withBasePath(input.pathname);
    }
    return input;
  }
  if (typeof Request !== "undefined" && input instanceof Request) {
    const u = new URL(input.url);
    if (u.origin === window.location.origin) {
      const next = withBasePath(u.pathname);
      if (next !== u.pathname) {
        u.pathname = next;
        return new Request(u.toString(), input);
      }
    }
  }
  return input;
}
