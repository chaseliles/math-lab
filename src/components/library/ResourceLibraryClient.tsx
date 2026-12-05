"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { rateShortcut } from "@/lib/shortcut-actions";
import { DraftPreviewCard, TipCard, VideoCard } from "./LibraryCards";
import { filterLibrary } from "./filterLibrary";
import type {
  KindFilter,
  LibraryItem,
  PendingPreview,
  SortKey,
} from "./types";

export type {
  KindFilter,
  LibraryItem,
  PendingPreview,
  TipCardData,
  VideoCardData,
} from "./types";

export function ResourceLibraryClient({
  items: initial,
  pendingPreviews: pendingInitial = [],
  initialKind = "ALL",
}: {
  items: LibraryItem[];
  pendingPreviews?: PendingPreview[];
  initialKind?: KindFilter;
}) {
  const [items, setItems] = useState(initial);
  const [pendingList, setPendingList] = useState(pendingInitial);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<KindFilter>(initialKind);
  const [contest, setContest] = useState("ALL");
  const [topic, setTopic] = useState("ALL");
  const [minStars, setMinStars] = useState("ALL");
  const [sort, setSort] = useState<SortKey>("position");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [includePreviews, setIncludePreviews] = useState(true);
  const [pending, startTransition] = useTransition();
  const [ratingId, setRatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [researching, setResearching] = useState(false);
  const [researchMsg, setResearchMsg] = useState<string | null>(null);
  const [activePreview, setActivePreview] = useState<PendingPreview | null>(
    null
  );

  useEffect(() => {
    setItems(initial);
  }, [initial]);
  useEffect(() => {
    setPendingList(pendingInitial);
  }, [pendingInitial]);
  useEffect(() => {
    if (q.trim().length >= 2) {
      setSort("relevance");
      setSortDir("desc");
    }
  }, [q]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    for (const s of items) {
      if (s.topic) set.add(s.topic);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const tipCount = items.filter((i) => i.kind === "tip").length;
  const videoCount = items.filter((i) => i.kind === "video").length;

  const { filtered, smartEmpty, scoreById, matchingPreviews } = useMemo(
    () =>
      filterLibrary({
        items,
        pendingList,
        query: q,
        kind,
        contest,
        topic,
        minStars,
        sort,
        sortDir,
        includePreviews,
        activePreviewId: activePreview?.id ?? null,
      }),
    [
      items,
      pendingList,
      q,
      kind,
      contest,
      topic,
      minStars,
      sort,
      sortDir,
      includePreviews,
      activePreview,
    ]
  );

  function onRate(id: string, stars: number) {
    setError(null);
    setRatingId(id);
    setItems((list) =>
      list.map((s) => {
        if (s.kind !== "tip" || s.id !== id) return s;
        const prevMine = s.myStars;
        let count = s.ratingCount;
        let sum = s.avgStars * s.ratingCount;
        if (prevMine == null) {
          count += 1;
          sum += stars;
        } else {
          sum = sum - prevMine + stars;
        }
        const avg = count > 0 ? sum / count : 0;
        return {
          ...s,
          myStars: stars,
          ratingCount: count,
          avgStars: Math.round(avg * 10) / 10,
        };
      })
    );
    startTransition(async () => {
      const res = await rateShortcut(id, stars);
      setRatingId(null);
      if (!res.ok) setError(res.error);
    });
  }

  async function askGrokResearch() {
    const query = q.trim();
    if (query.length < 2) return;
    setResearching(true);
    setResearchMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/shortcuts/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          contest: contest === "ALL" ? undefined : contest,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Research failed");
        return;
      }
      setResearchMsg(data.message || "Done.");
      if (
        (data.mode === "draft_pending" || data.mode === "already_pending") &&
        data.draft?.bodyMd
      ) {
        const draft: PendingPreview = {
          id: data.draft.id,
          contest: data.draft.contest,
          topic: data.draft.topic || "",
          title: data.draft.title,
          bodyMd: data.draft.bodyMd,
          sourceQuery: data.draft.sourceQuery || query,
          quality: data.draft.quality ?? null,
          reason: data.draft.reason || "",
        };
        setPendingList((list) => {
          if (list.some((p) => p.id === draft.id)) {
            return list.map((p) => (p.id === draft.id ? { ...p, ...draft } : p));
          }
          return [draft, ...list];
        });
        setActivePreview(draft);
        setIncludePreviews(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setResearching(false);
    }
  }

  const showResearchCta =
    kind !== "video" &&
    q.trim().length >= 2 &&
    smartEmpty &&
    !activePreview &&
    matchingPreviews.length === 0;

  const previewCount =
    (activePreview ? 1 : 0) + (includePreviews ? matchingPreviews.length : 0);

  function clearSearch() {
    setQ("");
    setResearchMsg(null);
    setActivePreview(null);
  }

  return (
    <div className="space-y-4">
      <div className="studio-well !p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/8 px-3 py-2.5 sm:px-3.5">
          <label className="relative min-w-[12rem] flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lab-faint,#9a9ba3)]">
              ⌕
            </span>
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setResearchMsg(null);
              }}
              placeholder="Search tips & videos…"
              className="w-full rounded-full border border-white/10 bg-[#07070a] py-2 pl-9 pr-9 font-sans text-sm text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            />
            {q ? (
              <button
                type="button"
                aria-label="Clear search"
                title="Clear search"
                onClick={clearSearch}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[var(--lab-faint,#9a9ba3)] hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            ) : null}
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as KindFilter)}
              className="rounded-full border border-white/10 bg-[#07070a] px-2.5 py-2 font-sans text-xs font-medium text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            >
              <option value="ALL">All types ({tipCount + videoCount})</option>
              <option value="tip">Tips ({tipCount})</option>
              <option value="video">Videos ({videoCount})</option>
            </select>
            <select
              value={contest}
              onChange={(e) => {
                setContest(e.target.value);
                setTopic("ALL");
              }}
              className="rounded-full border border-white/10 bg-[#07070a] px-2.5 py-2 font-sans text-xs font-medium text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            >
              <option value="ALL">All contests</option>
              <option value="NUMBER_SENSE">Number Sense</option>
              <option value="CALCULATOR">Calculator</option>
              <option value="MATHEMATICS">Mathematics</option>
            </select>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="max-w-[11rem] rounded-full border border-white/10 bg-[#07070a] px-2.5 py-2 font-sans text-xs font-medium text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            >
              <option value="ALL">All topics</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={minStars}
              onChange={(e) => setMinStars(e.target.value)}
              className="rounded-full border border-white/10 bg-[#07070a] px-2.5 py-2 font-sans text-xs font-medium text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              title="Filters tips by rating; videos still show in All"
            >
              <option value="ALL">Any tip rating</option>
              <option value="4">Tips 4+ stars</option>
              <option value="3">Tips 3+ stars</option>
              <option value="2">Tips 2+ stars</option>
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-full border border-white/10 bg-[#07070a] px-2.5 py-2 font-sans text-xs font-medium text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            >
              <option value="relevance">Best match</option>
              <option value="position">Library order</option>
              <option value="kind">Type</option>
              <option value="rating">Tip usefulness</option>
              <option value="title">Title</option>
              <option value="topic">Topic</option>
              <option value="contest">Contest</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
              className="lab-pill lab-pill-sm lab-pill-ghost"
            >
              {sortDir === "asc" ? "↑" : "↓"}
            </button>
          </div>
          <span className="ml-auto shrink-0 rounded-full border border-white/10 bg-white/[0.08] px-2.5 py-1 font-sans text-[11px] font-semibold tabular-nums text-[var(--lab-ink,#f3f5fb)]">
            {filtered.length}
            {previewCount > 0 && (
              <span className="font-normal text-amber-100">
                {" "}
                +{previewCount} preview
              </span>
            )}
            <span className="font-normal text-[var(--lab-faint,#9a9ba3)]"> / {items.length}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs text-[var(--lab-dim,#c8c9ce)] sm:px-3.5">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2 py-1 font-medium text-[var(--lab-ink,#f3f5fb)]">
            <input
              type="checkbox"
              className="rounded border-white/20 bg-transparent"
              checked={includePreviews}
              onChange={(e) => setIncludePreviews(e.target.checked)}
            />
            Show tip previews
            {pendingList.length > 0 && (
              <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-1.5 text-[10px] font-semibold text-amber-100">
                {pendingList.length}
              </span>
            )}
          </label>
          <span className="hidden sm:inline">
            Tips and videos in one place. Videos play in-page when YouTube/Vimeo.
          </span>
          {(q ||
            kind !== "ALL" ||
            contest !== "ALL" ||
            topic !== "ALL" ||
            minStars !== "ALL" ||
            activePreview) && (
            <button
              type="button"
              className="lab-pill lab-pill-sm lab-pill-ghost"
              onClick={() => {
                clearSearch();
                setKind("ALL");
                setContest("ALL");
                setTopic("ALL");
                setMinStars("ALL");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-300/25 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">
          {error}
        </p>
      )}
      {researchMsg && (
        <p className="rounded-lg border border-emerald-300/25 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-100">
          {researchMsg}
        </p>
      )}

      {showResearchCta && (
        <div className="studio-well">
          <p className="text-sm font-medium">
            No library tip matched &ldquo;{q.trim()}&rdquo;
          </p>
          <p className="mt-1 text-sm text-[var(--lab-dim,#c8c9ce)]">
            Ask Grok to draft a contest-style shortcut tip (preview until
            instructor approves).
          </p>
          <button
            type="button"
            disabled={researching}
            onClick={() => void askGrokResearch()}
            className="lab-pill lab-pill-solid mt-3 disabled:opacity-60"
          >
            {researching ? "Researching with Grok…" : "Research with Grok"}
          </button>
        </div>
      )}

      {(activePreview || matchingPreviews.length > 0) && includePreviews && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="studio-section-title !mb-0 text-amber-100">
              Unpublished tip previews
            </h2>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {activePreview && (
              <DraftPreviewCard
                draft={activePreview}
                highlight
                onDismiss={() => setActivePreview(null)}
              />
            )}
            {matchingPreviews.map((p) => (
              <DraftPreviewCard
                key={p.id}
                draft={p}
                onDismiss={() =>
                  setPendingList((list) => list.filter((x) => x.id !== p.id))
                }
              />
            ))}
          </div>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="flex items-center gap-2">
          <h2 className="studio-section-title">Library</h2>
          <span className="h-px flex-1 bg-white/10" />
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((item) =>
          item.kind === "video" ? (
            <VideoCard key={`v-${item.id}`} v={item} />
          ) : (
            <TipCard
              key={`t-${item.id}`}
              s={item}
              matched={scoreById.has(item.id)}
              ratingId={ratingId}
              pending={pending}
              onRate={onRate}
            />
          )
        )}
      </div>

      {!filtered.length &&
        !showResearchCta &&
        !activePreview &&
        matchingPreviews.length === 0 && (
          <p className="studio-well px-4 py-8 text-center text-[var(--lab-dim,#c8c9ce)]">
            No tips or videos match your filters.
          </p>
        )}
    </div>
  );
}
