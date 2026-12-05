/**
 * Decide which packet figures need human assignment (packet question #).
 */
import { promptClearlyNeedsFigure } from "@/lib/pdf-extract";
import type {
  ImportDraftFigureNeed,
  ImportGalleryImage,
} from "@/lib/import-progress";

export type ExtractedImageLike = {
  page: number;
  index: number;
  kind: "embedded" | "page-render";
  relUrl: string;
};

export type DraftForImageReview = {
  problemId?: string;
  promptMd?: string;
  sharedStemMd?: string;
  sourceNumbers?: string;
  topic?: string;
  imageUrls?: string[];
};

export type ImageReviewPayload = {
  imageGallery: ImportGalleryImage[];
  draftsNeedingImages: ImportDraftFigureNeed[];
  orphanImages: ImportGalleryImage[];
};

function preview(text: string, n = 160): string {
  const t = (text || "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

/**
 * Build gallery + lists of items that need instructor assignment after import.
 * Prefer embedded figures for orphan prompts; page-renders are last-resort.
 */
export function buildImageReview(
  drafts: DraftForImageReview[],
  extracted: ExtractedImageLike[]
): ImageReviewPayload {
  const linkedUrls = new Set<string>();
  for (const d of drafts) {
    for (const u of d.imageUrls || []) linkedUrls.add(u);
  }

  const gallery: ImportGalleryImage[] = extracted.map((img, i) => {
    const autoLinked = linkedUrls.has(img.relUrl);
    let suggested: string | null = null;
    if (autoLinked) {
      const hit = drafts.find((d) => (d.imageUrls || []).includes(img.relUrl));
      suggested = hit?.sourceNumbers?.trim() || null;
    }
    return {
      id: `${img.kind}-p${img.page}-i${img.index}-${i}`,
      relUrl: img.relUrl,
      page: img.page,
      kind: img.kind,
      index: img.index,
      suggestedSourceNumbers: suggested,
      autoLinked,
    };
  });

  const draftsNeedingImages: ImportDraftFigureNeed[] = [];
  for (const d of drafts) {
    if (!d.problemId) continue;
    const blob = `${d.sharedStemMd || ""}\n${d.promptMd || ""}`;
    const needs = promptClearlyNeedsFigure(blob);
    const hasImg = (d.imageUrls || []).length > 0;
    if (needs && !hasImg) {
      draftsNeedingImages.push({
        problemId: d.problemId,
        sourceNumbers: d.sourceNumbers || "",
        topic: d.topic || "",
        promptPreview: preview(d.promptMd || d.sharedStemMd || ""),
        imageUrls: [],
      });
    }
  }

  // Orphans: embedded figures not linked; only include page-renders if
  // no embedded images exist for that page and some draft still needs a figure.
  const orphans: ImportGalleryImage[] = [];
  const embeddedOrphans = gallery.filter(
    (g) => g.kind === "embedded" && !g.autoLinked
  );
  orphans.push(...embeddedOrphans);

  if (draftsNeedingImages.length) {
    const pagesWithEmbedded = new Set(
      gallery.filter((g) => g.kind === "embedded").map((g) => g.page)
    );
    for (const g of gallery) {
      if (g.kind !== "page-render" || g.autoLinked) continue;
      if (pagesWithEmbedded.has(g.page)) continue;
      orphans.push(g);
    }
  }

  return {
    imageGallery: gallery,
    draftsNeedingImages,
    orphanImages: orphans,
  };
}

export function imageReviewNeedsAttention(r: ImageReviewPayload): boolean {
  return r.draftsNeedingImages.length > 0 || r.orphanImages.length > 0;
}
