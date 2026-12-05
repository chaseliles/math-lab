"use client";

import { useEffect, useState } from "react";
import { CONTESTS, type ContestMeta } from "@/lib/contests";
import { ContestSignupCards } from "@/components/contest/ContestSignupCards";
import {
  ContentWell,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";

export function ContestSignupClient({
  courseId,
  courseTitle,
  courseEnabled,
  initialSignups,
  themes,
}: {
  courseId: string | null;
  courseTitle: string | null;
  courseEnabled: string[];
  initialSignups: string[];
  themes: Record<string, { gradient: string; soft: string }>;
}) {
  const [liveSignups, setLiveSignups] = useState(initialSignups);
  const signupKey = initialSignups.join(",");
  useEffect(() => {
    setLiveSignups(initialSignups);
  }, [signupKey, initialSignups]);

  const list = courseEnabled
    .map((id) => CONTESTS[id as keyof typeof CONTESTS])
    .filter(Boolean) as ContestMeta[];
  const selected = new Set(liveSignups);

  return (
    <PageShell>
      <PageHero
        accent="contest"
        badge={courseTitle ? `Contests · ${courseTitle}` : "Contests"}
        title="Your"
        titleAccent="events"
        description="Tap the contests you will compete in. Home and mocks update as soon as you pick."
        stats={[
          {
            label: "selected",
            value: liveSignups.length,
            tone: "text-cyan-300",
          },
          {
            label: "offered",
            value: list.length,
            tone: "text-indigo-300",
          },
        ]}
        actions={
          <HeroActions>
            <HeroActionLink href="/app" icon="★">
              Today
            </HeroActionLink>
            <HeroActionLink
              href={`/app/practice-tests?e=${[...liveSignups].sort().join(".")}`}
              icon="⏱"
            >
              Full mock
            </HeroActionLink>
            <HeroActionLink href="/app/account" icon="⚙">
              Account
            </HeroActionLink>
          </HeroActions>
        }
      >
        <div className="flex flex-wrap gap-2">
          {list.map((c) => {
            const on = selected.has(c.id);
            return (
              <span
                key={c.id}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  on
                    ? "border-teal-400/40 bg-teal-500/20 text-teal-100"
                    : "border-white/10 bg-white/[0.06] text-slate-400"
                }`}
              >
                {on ? "● " : "○ "}
                {c.shortName}
              </span>
            );
          })}
          {!list.length ? (
            <p className="text-sm text-slate-400">
              Your coach has not enabled any events yet.
            </p>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          You can change this later under Account.
        </p>
      </PageHero>

      <ContentWell>
        <ContestSignupCards
          courseId={courseId}
          courseEnabled={courseEnabled}
          initialSignups={initialSignups}
          themes={themes}
          onChange={setLiveSignups}
        />
      </ContentWell>
    </PageShell>
  );
}
