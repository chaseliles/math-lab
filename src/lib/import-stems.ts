/**
 * Expand shared multi-problem stems so each practice item is self-contained.
 * Example: "Use the following for problems 1–2" → copy stem into both prompts.
 */

export type ImageRef = {
  page?: number;
  figureIndex?: number;
  figureHint?: string;
  role?: string;
};

export type ImportDraftRaw = {
  promptMd?: string;
  answerType?: string;
  canonicalAnswer?: string;
  choices?: string[] | { id: string; label: string }[];
  topic?: string;
  difficulty?: number;
  solutionMd?: string;
  tags?: string[];
  sourceNumbers?: string;
  stemGroupId?: string;
  sharedStemMd?: string;
  images?: ImageRef[];
  /** Filled after local extract */
  imageUrls?: string[];
  wikiMd?: string;
  problemId?: string;
};

export function expandSharedStems(drafts: ImportDraftRaw[]): ImportDraftRaw[] {
  // Collect stem text + images by group
  const groupStem = new Map<string, string>();
  const groupImages = new Map<string, ImageRef[]>();

  for (const d of drafts) {
    const gid = (d.stemGroupId || "").trim();
    if (!gid) continue;
    if (d.sharedStemMd?.trim()) {
      const prev = groupStem.get(gid) || "";
      if (d.sharedStemMd.trim().length > prev.length) {
        groupStem.set(gid, d.sharedStemMd.trim());
      }
    }
    if (d.images?.length) {
      const existing = groupImages.get(gid) || [];
      groupImages.set(gid, mergeImageRefs(existing, d.images));
    }
  }

  // Also detect stems embedded only on first problem of a group
  for (const d of drafts) {
    const gid = (d.stemGroupId || "").trim();
    if (!gid || groupStem.has(gid)) continue;
    // Heuristic: long prompt on first numbered item may contain stem
    if ((d.promptMd || "").length > 200) {
      groupStem.set(gid, extractLikelyStem(d.promptMd || ""));
    }
  }

  return drafts.map((d) => {
    const gid = (d.stemGroupId || "").trim();
    let promptMd = (d.promptMd || "").trim();
    const shared = gid ? groupStem.get(gid) : d.sharedStemMd?.trim();

    if (shared) {
      const normP = normalizeSpace(promptMd);
      const normS = normalizeSpace(shared);
      if (!normP.includes(normS.slice(0, Math.min(80, normS.length)))) {
        promptMd = `${shared}\n\n${promptMd}`.trim();
      }
    }

    let images = d.images ? [...d.images] : [];
    if (gid && groupImages.has(gid)) {
      images = mergeImageRefs(images, groupImages.get(gid)!);
    }

    // If images shared and empty on this item, copy group images
    if (gid && !images.length && groupImages.has(gid)) {
      images = [...(groupImages.get(gid) || [])];
    }

    return {
      ...d,
      promptMd,
      sharedStemMd: shared || d.sharedStemMd,
      images,
    };
  });
}

function mergeImageRefs(a: ImageRef[], b: ImageRef[]): ImageRef[] {
  const out = [...a];
  for (const img of b) {
    const key = `${img.page ?? "?"}|${img.figureIndex ?? "?"}|${img.figureHint ?? ""}`;
    const exists = out.some(
      (x) =>
        `${x.page ?? "?"}|${x.figureIndex ?? "?"}|${x.figureHint ?? ""}` === key
    );
    if (!exists) out.push(img);
  }
  return out;
}

function normalizeSpace(s: string) {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Pull first paragraph(s) as stem when only one problem carries the full text. */
function extractLikelyStem(prompt: string): string {
  const parts = prompt.split(/\n\n+/);
  if (parts.length <= 1) return prompt;
  // Drop last short question-looking paragraph
  const last = parts[parts.length - 1];
  if (last.length < 120 || /\?\s*$/.test(last) || /^(what|find|which|compute)/i.test(last)) {
    return parts.slice(0, -1).join("\n\n").trim();
  }
  return parts[0].trim();
}

export function parseJsonArrayFromModel(raw: string): unknown[] {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
  cleaned = cleaned.replace(/```$/i, "").trim();
  try {
    const v = JSON.parse(cleaned);
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object" && Array.isArray((v as { problems?: unknown[] }).problems)) {
      return (v as { problems: unknown[] }).problems;
    }
  } catch {
    /* extract array slice */
  }
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start >= 0 && end > start) {
    try {
      const v = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(v)) return v;
    } catch {
      return [];
    }
  }
  return [];
}
