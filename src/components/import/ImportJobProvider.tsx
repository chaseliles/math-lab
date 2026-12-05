"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  IMPORT_HARD_CEILING_MS,
  IMPORT_STALL_MS,
  IMPORT_STEPS,
  initialImportStepStatuses,
  type ImportDraft,
  type ImportMeta,
  type StepStatus,
} from "@/lib/import-progress";

export type ImportJobPhase =
  | "idle"
  | "running"
  | "complete"
  | "error"
  | "cancelled";

export type ImportJobState = {
  phase: ImportJobPhase;
  fileName: string | null;
  percent: number;
  activeDetail: string | null;
  stepStatuses: Record<string, StepStatus>;
  jobId: string | null;
  drafts: ImportDraft[];
  meta: ImportMeta | null;
  warnings: string[];
  message: string | null;
  error: string | null;
  /** True when figures need packet # assignment */
  needsImageAssign: boolean;
};

type StartImportInput = {
  contest: string;
  sourceYear: string;
  sourceMeet: string;
  text: string;
  file: File | null;
  courseId: string;
};

type ImportJobContextValue = ImportJobState & {
  startImport: (input: StartImportInput) => Promise<void>;
  cancelImport: () => void;
  clearJob: () => void;
  setDrafts: (drafts: ImportDraft[] | ((prev: ImportDraft[]) => ImportDraft[])) => void;
  setMessage: (msg: string | null) => void;
  setError: (err: string | null) => void;
  setMeta: (meta: ImportMeta | null | ((prev: ImportMeta | null) => ImportMeta | null)) => void;
  markImageAssignDone: () => void;
  isBusy: boolean;
};

const emptyState = (): ImportJobState => ({
  phase: "idle",
  fileName: null,
  percent: 0,
  activeDetail: null,
  stepStatuses: initialImportStepStatuses(),
  jobId: null,
  drafts: [],
  meta: null,
  warnings: [],
  message: null,
  error: null,
  needsImageAssign: false,
});

const ImportJobContext = createContext<ImportJobContextValue | null>(null);

function needsAssignFromMeta(meta: ImportMeta | null | undefined): boolean {
  if (!meta) return false;
  return (
    (meta.draftsNeedingImages?.length ?? 0) > 0 ||
    (meta.orphanImages?.length ?? 0) > 0
  );
}

export function ImportJobProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ImportJobState>(emptyState);
  const abortRef = useRef<AbortController | null>(null);
  const abortReasonRef = useRef<string | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
    if (hardTimerRef.current) {
      clearTimeout(hardTimerRef.current);
      hardTimerRef.current = null;
    }
  }, []);

  const applyServerProgress = useCallback(
    (step: string, detail: string, pct: number) => {
      const idx = IMPORT_STEPS.findIndex((s) => s.id === step);
      setState((prev) => {
        const nextStatuses = { ...prev.stepStatuses };
        if (idx >= 0) {
          for (let i = 0; i < idx; i++) nextStatuses[IMPORT_STEPS[i].id] = "done";
          nextStatuses[step] = "active";
        }
        return {
          ...prev,
          stepStatuses: nextStatuses,
          activeDetail: detail,
          percent: Math.min(99, Math.max(0, pct)),
        };
      });
    },
    []
  );

  const cancelImport = useCallback(() => {
    abortReasonRef.current = "Import cancelled.";
    abortRef.current?.abort();
  }, []);

  const clearJob = useCallback(() => {
    if (state.phase === "running") {
      abortReasonRef.current = "Import cancelled.";
      abortRef.current?.abort();
    }
    clearTimers();
    abortRef.current = null;
    abortReasonRef.current = null;
    setState(emptyState());
  }, [clearTimers, state.phase]);

  const startImport = useCallback(
    async (input: StartImportInput) => {
      const f = input.file;
      if (!f && !input.text.trim()) {
        setState((prev) => ({
          ...prev,
          error: "Drop a PDF (or paste text) before importing.",
          phase: "error",
        }));
        return;
      }

      clearTimers();
      abortReasonRef.current = null;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setState({
        ...emptyState(),
        phase: "running",
        fileName: f?.name || "pasted text",
        percent: 2,
        activeDetail: "Starting import… streaming progress from server…",
        stepStatuses: initialImportStepStatuses(),
      });

      const resetStallTimer = () => {
        if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
        stallTimerRef.current = setTimeout(() => {
          abortReasonRef.current =
            "Import stalled — no progress from the server for 8 minutes. Retry; check Content studio for any partial drafts.";
          controller.abort();
        }, IMPORT_STALL_MS);
      };

      hardTimerRef.current = setTimeout(() => {
        abortReasonRef.current =
          "Import hit the 45-minute safety limit. Retry or split the packet.";
        controller.abort();
      }, IMPORT_HARD_CEILING_MS);

      resetStallTimer();

      const finishImport = (
        data: {
          jobId?: string;
          drafts?: ImportDraft[];
          meta?: ImportMeta;
          warnings?: string[];
        },
        hasFile: boolean
      ) => {
        clearTimers();
        const done: Record<string, StepStatus> = {};
        for (const s of IMPORT_STEPS) done[s.id] = "done";
        if (!hasFile) {
          done.upload = "skipped";
          done.images = "skipped";
        }
        const drafts = data.drafts || [];
        const meta = data.meta || null;
        const skipped = meta?.duplicatesSkipped ?? 0;
        const flagged = meta?.duplicatesFlagged ?? 0;
        const n = drafts.length;
        let message: string | null = null;
        if (n) {
          message = `Saved ${n} draft problem${n === 1 ? "" : "s"}. Review, edit if needed, then Publish all when ready.`;
          if (skipped || flagged) {
            message += ` Duplicates: ${skipped} skipped (already in bank)`;
            if (flagged) message += `, ${flagged} similar (kept for review)`;
            message += ".";
          }
        } else if (skipped) {
          message = `No new drafts — all ${skipped} question${skipped === 1 ? "" : "s"} already exist in the bank.`;
        } else {
          message = "Processed but no problems drafted. Check warnings.";
        }
        const needsImageAssign = needsAssignFromMeta(meta);
        if (needsImageAssign) {
          message +=
            " Some figures need packet question numbers — assign them below.";
        }
        setState({
          phase: "complete",
          fileName: f?.name || meta?.fileName || "import",
          percent: 100,
          activeDetail: "Import finished.",
          stepStatuses: done,
          jobId: data.jobId || null,
          drafts,
          meta,
          warnings: Array.isArray(data.warnings) ? data.warnings : [],
          message,
          error: null,
          needsImageAssign,
        });
      };

      try {
        const fd = new FormData();
        fd.set("contest", input.contest);
        fd.set("sourceYear", input.sourceYear);
        fd.set("sourceMeet", input.sourceMeet);
        fd.set("text", input.text);
        fd.set("courseId", input.courseId);
        if (f) fd.set("file", f);

        const res = await fetch("/api/import", {
          method: "POST",
          body: fd,
          signal: controller.signal,
        });

        if (!res.ok && !res.body) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            (errBody as { error?: string }).error ||
              `Import failed (${res.status})`
          );
        }

        if (!res.body) {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Import failed");
          finishImport(data, !!f);
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let completed = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          resetStallTimer();
          buffer += decoder.decode(value, { stream: true });

          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;

            let event: {
              type?: string;
              step?: string;
              detail?: string;
              percent?: number;
              error?: string;
              jobId?: string;
              drafts?: ImportDraft[];
              meta?: ImportMeta;
              warnings?: string[];
            };
            try {
              event = JSON.parse(line);
            } catch {
              continue;
            }

            if (event.type === "progress") {
              applyServerProgress(
                event.step || "prepare",
                event.detail || "Working…",
                typeof event.percent === "number" ? event.percent : 0
              );
            } else if (event.type === "complete") {
              completed = true;
              finishImport(event, !!f);
            } else if (event.type === "error") {
              throw new Error(event.error || "Import failed");
            } else if (event.error && !event.type) {
              throw new Error(event.error);
            }
          }
        }

        if (buffer.trim()) {
          try {
            const event = JSON.parse(buffer.trim()) as {
              type?: string;
              error?: string;
              jobId?: string;
              drafts?: ImportDraft[];
              meta?: ImportMeta;
              warnings?: string[];
            };
            if (event.type === "complete") {
              completed = true;
              finishImport(event, !!f);
            } else if (event.type === "error" || event.error) {
              throw new Error(event.error || "Import failed");
            }
          } catch (e) {
            if (!(e instanceof SyntaxError)) throw e;
          }
        }

        if (!completed) {
          throw new Error(
            "Import stream ended without a result. Check server logs and try again."
          );
        }
      } catch (err) {
        clearTimers();
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" || err.name === "TimeoutError");
        const msg = isAbort
          ? abortReasonRef.current || "Import was cancelled."
          : err instanceof Error
            ? err.message
            : "Import failed";
        setState((prev) => {
          const next = { ...prev.stepStatuses };
          for (const s of IMPORT_STEPS) {
            if (next[s.id] === "active") next[s.id] = "error";
          }
          return {
            ...prev,
            phase: isAbort ? "cancelled" : "error",
            error: msg,
            activeDetail: msg,
            stepStatuses: next,
          };
        });
      } finally {
        clearTimers();
        abortRef.current = null;
        abortReasonRef.current = null;
      }
    },
    [applyServerProgress, clearTimers]
  );

  const setDrafts = useCallback(
    (drafts: ImportDraft[] | ((prev: ImportDraft[]) => ImportDraft[])) => {
      setState((prev) => ({
        ...prev,
        drafts: typeof drafts === "function" ? drafts(prev.drafts) : drafts,
      }));
    },
    []
  );

  const setMessage = useCallback((message: string | null) => {
    setState((prev) => ({ ...prev, message }));
  }, []);

  const setError = useCallback((error: string | null) => {
    setState((prev) => ({ ...prev, error }));
  }, []);

  const setMeta = useCallback(
    (
      meta: ImportMeta | null | ((prev: ImportMeta | null) => ImportMeta | null)
    ) => {
      setState((prev) => {
        const nextMeta = typeof meta === "function" ? meta(prev.meta) : meta;
        return {
          ...prev,
          meta: nextMeta,
          needsImageAssign: needsAssignFromMeta(nextMeta),
        };
      });
    },
    []
  );

  const markImageAssignDone = useCallback(() => {
    setState((prev) => ({
      ...prev,
      needsImageAssign: false,
      meta: prev.meta
        ? {
            ...prev.meta,
            draftsNeedingImages: [],
            orphanImages: [],
          }
        : prev.meta,
      message: prev.message
        ? prev.message.replace(
            / Some figures need packet question numbers — assign them below\./,
            ""
          )
        : prev.message,
    }));
  }, []);

  const value = useMemo<ImportJobContextValue>(
    () => ({
      ...state,
      startImport,
      cancelImport,
      clearJob,
      setDrafts,
      setMessage,
      setError,
      setMeta,
      markImageAssignDone,
      isBusy: state.phase === "running",
    }),
    [
      state,
      startImport,
      cancelImport,
      clearJob,
      setDrafts,
      setMessage,
      setError,
      setMeta,
      markImageAssignDone,
    ]
  );

  return (
    <ImportJobContext.Provider value={value}>
      {children}
    </ImportJobContext.Provider>
  );
}

export function useImportJob() {
  const ctx = useContext(ImportJobContext);
  if (!ctx) {
    throw new Error("useImportJob must be used within ImportJobProvider");
  }
  return ctx;
}

/** Safe optional hook for chrome that may render outside provider (shouldn't). */
export function useImportJobOptional() {
  return useContext(ImportJobContext);
}
