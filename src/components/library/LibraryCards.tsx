"use client";

import { useMemo, useState } from "react";
import { MathText } from "@/components/math/MathText";
import { Card } from "@/components/ui/Card";
import { StarRating } from "@/components/ui/StarRating";
import { parseVideoEmbed } from "@/lib/video-embed";
import {
  CONTEST_LABEL,
  type PendingPreview,
  type TipCardData,
  type VideoCardData,
} from "./types";

export function DraftPreviewCard({
  draft,
  onDismiss,
  highlight,
}: {
  draft: PendingPreview;
  onDismiss?: () => void;
  highlight?: boolean;
}) {
  return (
    <Card
      className={`flex flex-col !border-amber-300/30 !bg-amber-400/10 ${
        highlight ? "ring-1 ring-amber-200/50" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-100">
            Preview · awaiting instructor approval
          </p>
          <p className="mt-0.5 text-[11px] text-amber-100/80">
            {CONTEST_LABEL[draft.contest] || draft.contest}
            {draft.topic ? ` · ${draft.topic}` : ""}
            {draft.quality != null ? ` · Grok quality ${draft.quality}/5` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-100">
            Not published
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-md px-1.5 py-0.5 text-xs text-[var(--lab-faint,#9a9ba3)] hover:bg-white/10 hover:text-white"
              title="Hide this preview"
            >
              ×
            </button>
          )}
        </div>
      </div>
      {draft.sourceQuery ? (
        <p className="mt-2 text-xs text-[var(--lab-dim,#c8c9ce)]">
          From search:{" "}
          <span className="font-medium text-[var(--lab-ink,#f3f5fb)]">
            &ldquo;{draft.sourceQuery}&rdquo;
          </span>
        </p>
      ) : null}
      <h3 className="shortcut-title mt-2 text-lg font-medium leading-snug">
        <MathText className="text-lg font-medium prose-p:my-0">
          {draft.title}
        </MathText>
      </h3>
      <div className="mt-3 flex-1 text-sm text-[var(--lab-dim,#c8c9ce)]">
        <MathText>{draft.bodyMd}</MathText>
      </div>
      <p className="mt-3 text-xs font-medium text-amber-100/90">
        Instructors review under Content → Content approvals before this joins
        the library.
      </p>
    </Card>
  );
}

export function VideoCard({ v }: { v: VideoCardData }) {
  const [expanded, setExpanded] = useState(true);
  const embed = useMemo(() => parseVideoEmbed(v.url), [v.url]);

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-rose-200">
          Video
          {" · "}
          {CONTEST_LABEL[v.contest] || v.contest}
          {v.topic ? ` · ${v.topic}` : ""}
        </p>
        {embed ? (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="lab-pill lab-pill-sm lab-pill-ghost"
          >
            {expanded ? "Hide player" : "Show player"}
          </button>
        ) : null}
      </div>

      <h3 className="mt-1 text-lg font-medium leading-snug">
        {v.title}
      </h3>
      {v.description ? (
        <p className="mt-2 text-sm text-[var(--lab-dim,#c8c9ce)]">{v.description}</p>
      ) : null}

      {embed && expanded ? (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black">
          <div className="relative w-full pt-[56.25%]">
            <iframe
              src={embed.embedUrl}
              title={v.title}
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
        <a
          href={v.url}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium underline decoration-white/25 underline-offset-2"
        >
          Open original →
        </a>
        {!embed ? (
          <span className="text-xs text-[var(--lab-faint,#9a9ba3)]">
            Embed not available for this host — opens externally
          </span>
        ) : null}
      </div>
    </Card>
  );
}

export function TipCard({
  s,
  matched,
  ratingId,
  pending,
  onRate,
}: {
  s: TipCardData;
  matched?: boolean;
  ratingId: string | null;
  pending: boolean;
  onRate: (id: string, stars: number) => void;
}) {
  return (
    <Card className="flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lab-faint,#9a9ba3)]">
          Tip
          {" · "}
          {CONTEST_LABEL[s.contest] || s.contest}
          {s.topic ? ` · ${s.topic}` : ""}
        </p>
        <div className="flex items-center gap-1.5 text-xs text-[var(--lab-dim,#c8c9ce)]">
          {matched && (
            <span className="rounded-full border border-white/10 bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--lab-ink,#f3f5fb)]">
              match
            </span>
          )}
          <StarRating value={Math.round(s.avgStars)} size="sm" />
          <span className="tabular-nums">
            {s.ratingCount ? `${s.avgStars.toFixed(1)} (${s.ratingCount})` : "—"}
          </span>
        </div>
      </div>
      <h3 className="shortcut-title mt-1 text-lg font-medium leading-snug">
        <MathText className="text-lg font-medium prose-p:my-0">
          {s.title}
        </MathText>
      </h3>
      <div className="mt-3 flex-1 text-sm text-[var(--lab-dim,#c8c9ce)]">
        <MathText>{s.bodyMd}</MathText>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3">
        <span className="text-xs font-medium text-[var(--lab-dim,#c8c9ce)]">
          How useful is this tip?
        </span>
        <StarRating
          value={s.myStars ?? 0}
          interactive
          pending={pending && ratingId === s.id}
          onRate={(n) => onRate(s.id, n)}
        />
      </div>
    </Card>
  );
}
