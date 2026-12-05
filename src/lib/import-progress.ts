/** Shared import step definitions + client/server event shapes. */

export type ImportStep = {
  id: string;
  label: string;
  detail: string;
};

export type StepStatus = "pending" | "active" | "done" | "error" | "skipped";

export const IMPORT_STEPS: ImportStep[] = [
  {
    id: "prepare",
    label: "Prepare upload",
    detail: "Validate file type/size and package contest metadata.",
  },
  {
    id: "upload",
    label: "Upload packet",
    detail: "Send the PDF for private document reading (auto-expires).",
  },
  {
    id: "read",
    label: "Read the document",
    detail: "Walk problems, keys, and figures in the file.",
  },
  {
    id: "draft",
    label: "Draft structured problems",
    detail: "Build question records (including topic) in batches.",
  },
  {
    id: "stems",
    label: "Expand shared stems",
    detail: "Server copies multi-problem intros onto every related item.",
  },
  {
    id: "images",
    label: "Extract & attach diagrams",
    detail: "Render PDF pages / extract figures and link them to items.",
  },
  {
    id: "sort",
    label: "Normalize categories",
    detail: "Map topic labels to contest categories — usually instant.",
  },
  {
    id: "done",
    label: "Ready for review",
    detail: "Drafts appear below — edit topics, then publish.",
  },
];

/** Abort only if no progress/bytes for this long (one Grok pass can take several minutes). */
export const IMPORT_STALL_MS = 8 * 60_000;
/** Safety ceiling so a hung connection cannot run forever. */
export const IMPORT_HARD_CEILING_MS = 45 * 60_000;

export function initialImportStepStatuses(): Record<string, StepStatus> {
  return Object.fromEntries(
    IMPORT_STEPS.map((s) => [s.id, "pending" as StepStatus])
  );
}

export type ImportDraft = {
  problemId?: string;
  promptMd?: string;
  answerType?: string;
  canonicalAnswer?: string;
  topic?: string;
  difficulty?: number;
  solutionMd?: string;
  wikiMd?: string;
  choices?: string[] | { id: string; label: string }[];
  tags?: string[];
  sourceNumbers?: string;
  stemGroupId?: string;
  sharedStemMd?: string;
  imageUrls?: string[];
  images?: { page?: number; figureIndex?: number; figureHint?: string }[];
  duplicate?: {
    isDuplicate: boolean;
    skipCreate?: boolean;
    matches: Array<{
      problemId: string;
      status: string;
      reason: "source" | "prompt";
      sourceYear: number | null;
      sourceMeet: string;
      sourceProblemNumbers: string;
      topic: string;
      promptPreview: string;
    }>;
  };
};

export type ImportMeta = {
  fileName?: string;
  pageCount?: number;
  extractMethod?: string;
  charCount?: number;
  byTopic?: Record<string, number>;
  extractedPreview?: string;
  imageCount?: number;
  expectedMax?: number;
  duplicatesSkipped?: number;
  duplicatesFlagged?: number;
  skippedDuplicates?: Array<{
    promptMd?: string;
    topic?: string;
    sourceNumbers?: string;
    problemId?: string;
  }>;
  /** All extracted packet figures (for manual assignment). */
  imageGallery?: ImportGalleryImage[];
  /** Drafts that need a figure but have none linked. */
  draftsNeedingImages?: ImportDraftFigureNeed[];
  /** Extracted images not linked to any draft (assign packet #). */
  orphanImages?: ImportGalleryImage[];
};

export type ImportGalleryImage = {
  id: string;
  relUrl: string;
  page: number;
  kind: "embedded" | "page-render";
  index: number;
  /** Suggested packet question # from auto-map heuristics */
  suggestedSourceNumbers?: string | null;
  autoLinked?: boolean;
};

export type ImportDraftFigureNeed = {
  problemId: string;
  sourceNumbers: string;
  topic: string;
  promptPreview: string;
  imageUrls: string[];
};
