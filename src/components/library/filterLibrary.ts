import {
  SMART_MATCH_THRESHOLD,
  smartSearchItems,
} from "@/lib/shortcut-search";
import {
  type KindFilter,
  type LibraryItem,
  type PendingPreview,
  type SortKey,
  itemRating,
  libraryItemText,
} from "./types";

export type LibraryFilterInput = {
  items: LibraryItem[];
  pendingList: PendingPreview[];
  query: string;
  kind: KindFilter;
  contest: string;
  topic: string;
  /** Minimum tip stars, or "ALL". Only applied to tips; videos kept when kind is ALL unless minStars set with kind tip. */
  minStars: string;
  sort: SortKey;
  sortDir: "asc" | "desc";
  includePreviews: boolean;
  activePreviewId: string | null;
};

export type LibraryFilterResult = {
  filtered: LibraryItem[];
  smartEmpty: boolean;
  scoreById: Map<string, number>;
  matchingPreviews: PendingPreview[];
};

export function filterLibrary(
  input: LibraryFilterInput
): LibraryFilterResult {
  const {
    items,
    pendingList,
    kind,
    contest,
    topic,
    minStars,
    sort,
    sortDir,
    includePreviews,
    activePreviewId,
  } = input;
  const query = input.query.trim();
  const minStarN = minStars === "ALL" ? null : Number(minStars);

  const base = items.filter((s) => {
    if (kind !== "ALL" && s.kind !== kind) return false;
    if (contest !== "ALL" && s.contest !== contest) return false;
    if (topic !== "ALL" && s.topic !== topic) return false;
    if (minStarN != null) {
      // Rating filter only constrains tips; videos pass unless viewing tips-only with rating
      if (s.kind === "tip") {
        const r = itemRating(s);
        if (r == null || r < minStarN) return false;
      } else if (kind === "tip") {
        return false;
      }
      // kind ALL + minStars: show tips that pass + still show videos
    }
    return true;
  });

  const scores = new Map<string, number>();
  let list = base;
  let emptySmart = false;

  if (query.length >= 2) {
    const searchable = base.map((s) => ({
      id: s.id,
      contest: s.contest,
      topic: s.topic,
      title: s.title,
      text: libraryItemText(s),
    }));
    const hits = smartSearchItems(searchable, query, {
      threshold: SMART_MATCH_THRESHOLD,
    });
    for (const h of hits) scores.set(h.id, h.searchScore);
    const hitIds = new Set(hits.map((h) => h.id));
    list = base.filter((s) => hitIds.has(s.id));
    emptySmart = list.length === 0;
  } else if (query.length === 1) {
    const ql = query.toLowerCase();
    list = base.filter((s) =>
      `${s.title} ${s.topic} ${libraryItemText(s)}`.toLowerCase().includes(ql)
    );
    emptySmart = list.length === 0;
  }

  let previews: PendingPreview[] = [];
  if (includePreviews && pendingList.length && kind !== "video") {
    if (query.length >= 2) {
      const pSearch = pendingList.map((p) => ({
        id: p.id,
        contest: p.contest,
        topic: p.topic,
        title: p.title,
        text: `${p.bodyMd}\n${p.sourceQuery}`,
      }));
      const hits = smartSearchItems(pSearch, query, {
        threshold: SMART_MATCH_THRESHOLD * 0.85,
      });
      const idSet = new Set(hits.map((h) => h.id));
      const ql = query.toLowerCase();
      previews = pendingList.filter(
        (p) =>
          idSet.has(p.id) ||
          p.sourceQuery.toLowerCase().includes(ql) ||
          ql.includes(p.sourceQuery.toLowerCase())
      );
    }
  }
  if (activePreviewId) {
    previews = previews.filter((p) => p.id !== activePreviewId);
  }

  const dir = sortDir === "asc" ? 1 : -1;
  list = [...list].sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "relevance":
        cmp =
          (scores.get(a.id) || 0) - (scores.get(b.id) || 0) ||
          a.position - b.position;
        break;
      case "rating": {
        const ar = itemRating(a) ?? -1;
        const br = itemRating(b) ?? -1;
        cmp = ar - br;
        break;
      }
      case "kind":
        cmp = a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title);
        break;
      case "title":
        cmp = a.title.localeCompare(b.title);
        break;
      case "topic":
        cmp = a.topic.localeCompare(b.topic) || a.title.localeCompare(b.title);
        break;
      case "contest":
        cmp =
          a.contest.localeCompare(b.contest) ||
          a.position - b.position ||
          a.title.localeCompare(b.title);
        break;
      case "position":
      default:
        cmp =
          a.contest.localeCompare(b.contest) ||
          a.kind.localeCompare(b.kind) ||
          a.position - b.position ||
          a.title.localeCompare(b.title);
        break;
    }
    return cmp * dir;
  });

  return {
    filtered: list,
    smartEmpty: emptySmart,
    scoreById: scores,
    matchingPreviews: previews,
  };
}
