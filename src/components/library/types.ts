export type TipCardData = {
  kind: "tip";
  id: string;
  contest: string;
  topic: string;
  title: string;
  bodyMd: string;
  position: number;
  avgStars: number;
  ratingCount: number;
  myStars: number | null;
};

export type VideoCardData = {
  kind: "video";
  id: string;
  contest: string;
  topic: string;
  title: string;
  description: string;
  url: string;
  position: number;
};

export type LibraryItem = TipCardData | VideoCardData;

/** Unpublished Grok tip draft */
export type PendingPreview = {
  id: string;
  contest: string;
  topic: string;
  title: string;
  bodyMd: string;
  sourceQuery: string;
  quality?: number | null;
  reason?: string;
};

export type KindFilter = "ALL" | "tip" | "video";

export type SortKey =
  | "rating"
  | "title"
  | "topic"
  | "contest"
  | "position"
  | "relevance"
  | "kind";

export const CONTEST_LABEL: Record<string, string> = {
  NUMBER_SENSE: "Number Sense",
  CALCULATOR: "Calculator",
  MATHEMATICS: "Mathematics",
};

/** Search blob for smart search */
export function libraryItemText(item: LibraryItem): string {
  if (item.kind === "tip") return item.bodyMd;
  return `${item.description}\n${item.url}\n${item.title}`;
}

export function itemRating(item: LibraryItem): number | null {
  return item.kind === "tip" && item.ratingCount > 0 ? item.avgStars : null;
}
