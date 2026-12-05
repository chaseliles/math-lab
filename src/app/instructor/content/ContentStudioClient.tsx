"use client";

import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { MathText } from "@/components/math/MathText";
import { ApiCostButton, ApiCostInline } from "@/components/ai/ApiCostPanel";
import {
  bulkDeleteProblems,
  bulkSetProblemStatus,
  createProblem,
  createShortcut,
  createVideo,
  deleteAllProblems,
} from "@/lib/instructor-actions";
import { problemEditorHref } from "@/lib/utils";
import {
  HeroActionButton,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";

type ProblemStatus = "DRAFT" | "REVIEW" | "PUBLISHED" | "ARCHIVED";

export type StudioProblem = {
  id: string;
  contest: string;
  topic: string;
  subtopic: string;
  status: string;
  difficulty: number;
  answerType: string;
  canonicalAnswer: string;
  promptMd: string;
  sourceMeet: string;
  sourceYear: number | null;
  sourceProblemNumbers: string;
  stemGroupId: string;
  imageUrls: string[];
  updatedAt: string;
};

export type StudioUpload = {
  id: string;
  fileName: string;
  contest: string;
  status: string;
  sourceMeet: string;
  sourceYear: number | null;
  createdAt: string;
  errorMessage: string;
  uploader: string;
};

/** One dock panel under the header at a time */
type DockPanel = "search" | "problem" | "shortcut" | "video" | null;

type SortKey =
  | "updated"
  | "topic"
  | "contest"
  | "difficulty"
  | "source"
  | "status";

function uploadStatusTone(status: string) {
  switch (status) {
    case "COMPLETED":
      return "border-emerald-400/30 bg-emerald-500/15 text-[#6ee7b7]";
    case "READY_FOR_REVIEW":
      return "border-[rgba(77,138,255,0.35)] bg-[rgba(77,138,255,0.16)] text-[#c5d4ff]";
    case "PROCESSING":
    case "PENDING":
      return "border-amber-400/30 bg-amber-500/15 text-[#fcd34d]";
    case "FAILED":
      return "border-rose-400/30 bg-rose-500/15 text-[#fb7185]";
    default:
      return "border-white/10 bg-white/[0.06] text-[color:var(--lab-dim)]";
  }
}

export type StudioInitialFilters = {
  contest?: string;
  status?: string;
  q?: string;
  meet?: string;
  year?: string;
};

export type FocusImportJob = {
  jobId: string;
  fileName: string;
  contest: string;
  sourceMeet: string;
  sourceYear: number | null;
  problemIds: string[];
};

export function ContentStudioClient({
  problems: problemsProp,
  uploads = [],
  initialFilters,
  focusImportJob = null,
  hosted,
}: {
  problems: StudioProblem[];
  uploads?: StudioUpload[];
  initialFilters?: StudioInitialFilters;
  /** When set (e.g. from /instructor/content?job=…), only show that packet's problems. */
  focusImportJob?: FocusImportJob | null;
  hosted: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  /** Local copy so bulk actions update the list immediately (avoids frozen/empty UI). */
  const [problems, setProblems] = useState(problemsProp);
  const [dock, setDock] = useState<DockPanel>(
    focusImportJob || initialFilters?.q || initialFilters?.meet
      ? "search"
      : null
  );
  /** Panel kept mounted while height animates closed */
  const [dockShown, setDockShown] = useState<DockPanel>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockHeight, setDockHeight] = useState(0);
  const dockMeasureRef = useRef<HTMLDivElement>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [q, setQ] = useState(initialFilters?.q || "");
  const [contest, setContest] = useState(initialFilters?.contest || "ALL");
  const [topic, setTopic] = useState("ALL");
  const [status, setStatus] = useState(initialFilters?.status || "ALL");
  /** ALL | WITH | WITHOUT — filter by attached figure(s) */
  const [imageFilter, setImageFilter] = useState<"ALL" | "WITH" | "WITHOUT">(
    "ALL"
  );
  const [sort, setSort] = useState<SortKey>(
    focusImportJob ? "source" : "updated"
  );
  const [sortDir, setSortDir] = useState<"asc" | "desc">(
    focusImportJob ? "asc" : "desc"
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmNuke, setConfirmNuke] = useState(false);
  const [nukeText, setNukeText] = useState("");
  const [newContest, setNewContest] = useState(hosted[0]?.id || "MATHEMATICS");
  const [newTopic, setNewTopic] = useState("");
  const [newAnswerType, setNewAnswerType] = useState("MULTIPLE_CHOICE");
  const [newPrompt, setNewPrompt] = useState("");
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  /** Scope list to one import job's problem ids (null = all problems). */
  const [jobScope, setJobScope] = useState<FocusImportJob | null>(
    focusImportJob
  );

  useEffect(() => {
    setProblems(problemsProp);
  }, [problemsProp]);

  useEffect(() => {
    setJobScope(focusImportJob);
    if (focusImportJob) {
      setContest(focusImportJob.contest || "ALL");
      setSort("source");
      setSortDir("asc");
      setDock("search");
    }
  }, [focusImportJob]);

  async function createWithGrok() {
    setGenLoading(true);
    setGenError(null);
    try {
      const res = await fetch("/api/ai/generate-problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contest: newContest,
          topic: newTopic,
          answerType: newAnswerType,
          starterPrompt: newPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generate failed");
      const id = data.id || data.problem?.id;
      if (!id) throw new Error("No problem id returned");
      router.push(`/instructor/content/problems/${id}`);
      router.refresh();
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Generate failed");
    } finally {
      setGenLoading(false);
    }
  }

  const topics = useMemo(() => {
    const s = new Set(problems.map((p) => p.topic || "General"));
    return [...s].sort();
  }, [problems]);

  const jobIdSet = useMemo(() => {
    if (!jobScope?.problemIds?.length) return null;
    return new Set(jobScope.problemIds);
  }, [jobScope]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const meetQ = (initialFilters?.meet || "").trim().toLowerCase();
    const yearQ = (initialFilters?.year || "").trim();

    let list = problems.filter((p) => {
      if (jobIdSet && !jobIdSet.has(p.id)) {
        // Fall back: if job has no linked ids yet, match contest/meet/year
        if (jobScope && jobScope.problemIds.length === 0) {
          if (jobScope.contest && p.contest !== jobScope.contest) return false;
          if (
            jobScope.sourceMeet &&
            p.sourceMeet.trim().toLowerCase() !==
              jobScope.sourceMeet.trim().toLowerCase()
          ) {
            return false;
          }
          if (
            jobScope.sourceYear != null &&
            p.sourceYear !== jobScope.sourceYear
          ) {
            return false;
          }
        } else {
          return false;
        }
      }
      if (contest !== "ALL" && p.contest !== contest) return false;
      if (topic !== "ALL" && (p.topic || "General") !== topic) return false;
      if (status !== "ALL" && p.status !== status) return false;
      if (imageFilter !== "ALL") {
        const hasImage = Array.isArray(p.imageUrls) && p.imageUrls.length > 0;
        if (imageFilter === "WITH" && !hasImage) return false;
        if (imageFilter === "WITHOUT" && hasImage) return false;
      }
      // Soft meet/year from URL when not using job id set
      if (!jobIdSet && meetQ && !p.sourceMeet.toLowerCase().includes(meetQ)) {
        return false;
      }
      if (
        !jobIdSet &&
        yearQ &&
        String(p.sourceYear ?? "") !== yearQ &&
        !String(p.sourceYear ?? "").includes(yearQ)
      ) {
        return false;
      }
      if (!query) return true;
      const hay = [
        p.promptMd,
        p.topic,
        p.subtopic,
        p.canonicalAnswer,
        p.sourceMeet,
        String(p.sourceYear ?? ""),
        p.sourceProblemNumbers,
        p.contest,
        p.answerType,
        p.stemGroupId,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(query);
    });

    list = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sort) {
        case "topic":
          cmp = (a.topic || "").localeCompare(b.topic || "");
          break;
        case "contest":
          cmp = a.contest.localeCompare(b.contest);
          break;
        case "difficulty":
          cmp = a.difficulty - b.difficulty;
          break;
        case "source":
          cmp = `${a.sourceYear || 0}-${a.sourceMeet}-${String(a.sourceProblemNumbers || "").padStart(4, "0")}`.localeCompare(
            `${b.sourceYear || 0}-${b.sourceMeet}-${String(b.sourceProblemNumbers || "").padStart(4, "0")}`,
            undefined,
            { numeric: true }
          );
          break;
        case "status":
          cmp = a.status.localeCompare(b.status);
          break;
        case "updated":
        default:
          cmp =
            new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [
    problems,
    q,
    contest,
    topic,
    status,
    imageFilter,
    sort,
    sortDir,
    jobIdSet,
    jobScope,
    initialFilters?.meet,
    initialFilters?.year,
  ]);

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selected.has(p.id));
  const someSelected = selected.size > 0;

  function openDock(panel: Exclude<DockPanel, null>) {
    setDock((prev) => (prev === panel ? null : panel));
  }

  function closeDock() {
    setDock(null);
  }

  /** Header stat chips → filter list + open Search dock */
  function applyStatusChip(next: "ALL" | "PUBLISHED" | "DRAFT") {
    setStatus(next);
    setSelected(new Set());
    setDeleteMsg(null);
    setDeleteError(null);
    setDock("search");
  }

  function applyImageChip(next: "ALL" | "WITH" | "WITHOUT") {
    setImageFilter(next);
    setSelected(new Set());
    setDeleteMsg(null);
    setDeleteError(null);
    setDock("search");
  }

  // Open: mount content, then expand height so CSS can transition.
  // Close: collapse height first, unmount after the transition.
  useEffect(() => {
    if (!dock) {
      setDockOpen(false);
      setDockHeight(0);
      const t = window.setTimeout(() => setDockShown(null), 520);
      return () => window.clearTimeout(t);
    }
    setDockShown(dock);
    let cancelled = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!cancelled) setDockOpen(true);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [dock]);

  // Measure drawer once when it opens / switches — avoid ResizeObserver feedback loops
  useLayoutEffect(() => {
    if (!dockShown || !dockOpen) return;
    const el = dockMeasureRef.current;
    if (!el) return;
    const next = el.scrollHeight;
    setDockHeight((prev) => (Math.abs(prev - next) < 1 ? prev : next));
  }, [dockShown, dockOpen, genError]);

  const dockBtn = (panel: Exclude<DockPanel, null>, label: string) => {
    const active = dock === panel;
    return (
      <HeroActionButton
        active={active}
        icon={panel === "search" ? "⌕" : "+"}
        onClick={() => openDock(panel)}
        aria-expanded={active}
      >
        {label}
      </HeroActionButton>
    );
  };

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllFiltered() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const p of filtered) next.delete(p.id);
      } else {
        for (const p of filtered) next.add(p.id);
      }
      return next;
    });
  }

  function runSetStatus(nextStatus: ProblemStatus, label: string) {
    if (!selected.size) return;
    const n = selected.size;
    if (
      !window.confirm(
        `${label} ${n} selected problem${n === 1 ? "" : "s"}?`
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeleteMsg(null);
    const ids = [...selected];
    const idSet = new Set(ids);
    const prevSnapshot = problems;
    // Optimistic update — keeps the UI responsive instead of freezing on empty filters.
    setProblems((list) =>
      list.map((p) =>
        idSet.has(p.id)
          ? { ...p, status: nextStatus, updatedAt: new Date().toISOString() }
          : p
      )
    );
    setSelected(new Set());
    setStatus(nextStatus);
    setDeleteMsg(
      `${label}: ${n} problem${n === 1 ? "" : "s"}…`
    );
    closeDock();
    startTransition(async () => {
      const res = await bulkSetProblemStatus(ids, nextStatus);
      if (res.error) {
        setProblems(prevSnapshot);
        setDeleteError(res.error);
        setDeleteMsg(null);
        return;
      }
      setDeleteMsg(
        `${label}: ${res.updated} problem${res.updated === 1 ? "" : "s"}.`
      );
      router.refresh();
    });
  }

  function runDeleteSelected() {
    if (!selected.size) return;
    const n = selected.size;
    if (
      !window.confirm(
        `Delete ${n} selected problem${n === 1 ? "" : "s"}? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeleteMsg(null);
    const ids = [...selected];
    const idSet = new Set(ids);
    const prevSnapshot = problems;
    setProblems((list) => list.filter((p) => !idSet.has(p.id)));
    setSelected(new Set());
    closeDock();
    startTransition(async () => {
      const res = await bulkDeleteProblems(ids);
      if (res.error) {
        setProblems(prevSnapshot);
        setDeleteError(res.error);
        return;
      }
      setDeleteMsg(`Deleted ${res.deleted} problem${res.deleted === 1 ? "" : "s"}.`);
      router.refresh();
    });
  }

  function runDeleteFiltered() {
    if (!filtered.length) return;
    const n = filtered.length;
    if (
      !window.confirm(
        `Delete all ${n} problem${n === 1 ? "" : "s"} matching the current filters? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeleteMsg(null);
    const ids = filtered.map((p) => p.id);
    const idSet = new Set(ids);
    const prevSnapshot = problems;
    setProblems((list) => list.filter((p) => !idSet.has(p.id)));
    setSelected(new Set());
    closeDock();
    startTransition(async () => {
      const res = await bulkDeleteProblems(ids);
      if (res.error) {
        setProblems(prevSnapshot);
        setDeleteError(res.error);
        return;
      }
      setDeleteMsg(`Deleted ${res.deleted} filtered problem${res.deleted === 1 ? "" : "s"}.`);
      router.refresh();
    });
  }

  function runDeleteAll() {
    if (nukeText !== "DELETE ALL") {
      setDeleteError('Type "DELETE ALL" exactly to wipe your courses’ problems.');
      return;
    }
    if (
      !window.confirm(
        `Permanently delete ALL ${problems.length} problems in your courses? Other coaches’ classes are not touched.`
      )
    ) {
      return;
    }
    setDeleteError(null);
    setDeleteMsg(null);
    closeDock();
    startTransition(async () => {
      const res = await deleteAllProblems("DELETE ALL");
      if (res.error) {
        setDeleteError(res.error);
        return;
      }
      setSelected(new Set());
      setConfirmNuke(false);
      setNukeText("");
      setDeleteMsg(`Deleted entire bank (${res.deleted} problems).`);
      router.refresh();
    });
  }

  const bankStats = useMemo(() => {
    const byContest: Record<string, number> = {};
    let drafts = 0;
    let published = 0;
    let withImage = 0;
    let withoutImage = 0;
    for (const p of problems) {
      byContest[p.contest] = (byContest[p.contest] || 0) + 1;
      if (p.status === "DRAFT") drafts++;
      if (p.status === "PUBLISHED") published++;
      if (Array.isArray(p.imageUrls) && p.imageUrls.length > 0) withImage++;
      else withoutImage++;
    }
    return { byContest, drafts, published, withImage, withoutImage };
  }, [problems]);

  return (
    <PageShell className="relative">
      {pending && (
        <div
          className="pointer-events-none fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-white/10 bg-[#12121a] px-3 py-2 text-xs font-semibold text-[color:var(--lab-ink)]"
          role="status"
        >
          <span
            className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
            aria-hidden
          />
          Updating bank…
        </div>
      )}
      <PageHero
        badge="Problem bank"
        title="Content Studio"
        description={
          <>
            Search, edit, and publish problems.{" "}
            <Link
              href="/instructor/import"
              className="underline-offset-2 hover:underline"
            >
              Import packets
            </Link>{" "}
            to grow the bank.
          </>
        }
        stats={[
          { label: "total", value: problems.length },
          { label: "published", value: bankStats.published },
          { label: "drafts", value: bankStats.drafts },
        ]}
        actions={
          <HeroActions>
            {dockBtn("search", "Search & Filter")}
            {dockBtn("problem", "Add Question")}
            {dockBtn("shortcut", "Add Shortcut")}
            {dockBtn("video", "Add Video")}
          </HeroActions>
        }
      >
          {/* Clipped drawer: height 0↔measured; panel slides out under the title */}
          <div
            className="relative z-10 overflow-hidden transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[height]"
            style={{ height: dockOpen ? dockHeight : 0 }}
            aria-hidden={!dockOpen}
          >
            <div
              ref={dockMeasureRef}
              className="px-3 pb-3.5 pt-0.5 will-change-transform sm:px-3.5 sm:pb-4"
              style={{
                // Fully above the clip when closed → slides out the bottom of the header
                transform: dockOpen ? "translateY(0)" : "translateY(-100%)",
                transition:
                  "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {dockShown ? (
            <div
              key={dockShown}
              className="overflow-hidden rounded-xl border border-white/10 bg-[#12121a]"
            >
              {dockShown === "search" && (
                <>
                  <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-white/[0.03] px-3 py-2.5 sm:px-3.5">
                    <label className="relative min-w-[12rem] flex-1">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        ⌕
                      </span>
                      <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search prompt, topic, answer, meet, #…"
                        className="w-full rounded-xl border border-white/10 bg-[#0b0b10] py-2 pl-9 pr-9 font-sans text-sm text-[color:var(--lab-ink)] outline-none focus:border-[rgba(77,138,255,0.45)]"
                      />
                      {q ? (
                        <button
                          type="button"
                          aria-label="Clear search"
                          title="Clear search"
                          onClick={() => setQ("")}
                          className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--lab-faint)] hover:bg-white/10"
                        >
                          ×
                        </button>
                      ) : null}
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={contest}
                        onChange={(e) => setContest(e.target.value)}
                        className="rounded-lg border border-white/10 bg-[#0b0b10] px-2.5 py-2 font-sans text-xs font-medium text-[color:var(--lab-ink)]"
                        title="Contest"
                      >
                        {hosted.length !== 1 ? (
                          <option value="ALL">All contests</option>
                        ) : null}
                        {hosted.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="max-w-[9rem] rounded-lg border border-white/10 bg-[#0b0b10] px-2.5 py-2 font-sans text-xs font-medium text-[color:var(--lab-ink)]"
                        title="Topic"
                      >
                        <option value="ALL">All topics</option>
                        {topics.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="rounded-lg border border-white/10 bg-[#0b0b10] px-2.5 py-2 font-sans text-xs font-medium text-[color:var(--lab-ink)]"
                        title="Status"
                      >
                        <option value="ALL">All status</option>
                        <option value="PUBLISHED">Published</option>
                        <option value="DRAFT">Draft</option>
                        <option value="REVIEW">Review</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                      <select
                        value={imageFilter}
                        onChange={(e) =>
                          setImageFilter(
                            e.target.value as "ALL" | "WITH" | "WITHOUT"
                          )
                        }
                        className="rounded-lg border border-white/10 bg-[#0b0b10] px-2.5 py-2 font-sans text-xs font-medium text-[color:var(--lab-ink)]"
                        title="Figure / image attached"
                      >
                        <option value="ALL">All images</option>
                        <option value="WITH">
                          Has image ({bankStats.withImage})
                        </option>
                        <option value="WITHOUT">
                          No image ({bankStats.withoutImage})
                        </option>
                      </select>
                      <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as SortKey)}
                        className="rounded-lg border border-white/10 bg-[#0b0b10] px-2.5 py-2 font-sans text-xs font-medium text-[color:var(--lab-ink)]"
                        title="Sort"
                      >
                        <option value="updated">Updated</option>
                        <option value="topic">Topic</option>
                        <option value="contest">Contest</option>
                        <option value="difficulty">Difficulty</option>
                        <option value="source">Source</option>
                        <option value="status">Status</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                        }
                        className="lab-pill lab-pill-sm lab-pill-ghost"
                        title="Sort direction"
                      >
                        {sortDir === "asc" ? "↑" : "↓"}
                      </button>
                    </div>
                    <span className="ml-auto shrink-0 rounded-full bg-white px-2.5 py-1 font-sans text-[11px] font-semibold tabular-nums text-[#0a0a0c]">
                      {filtered.length}
                      <span className="font-normal text-slate-400">
                        {" "}
                        / {problems.length}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 bg-white/[0.03] px-3 py-2 sm:px-3.5">
                    <label
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 font-sans text-xs font-medium text-[color:var(--lab-ink)] hover:bg-white/[0.08]"
                      title={
                        allFilteredSelected
                          ? "Deselect all shown"
                          : "Select all matching filters"
                      }
                    >
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleAllFiltered}
                        disabled={!filtered.length || pending}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-1 focus:ring-indigo-500"
                      />
                      <span>
                        {allFilteredSelected ? "Deselect" : "Select all"}
                      </span>
                      {someSelected && (
                        <span className="rounded-md bg-[rgba(77,138,255,0.16)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#c5d4ff]">
                          {selected.size}
                        </span>
                      )}
                    </label>

                    <span
                      className="mx-0.5 hidden h-5 w-px bg-slate-200 sm:block"
                      aria-hidden
                    />

                    <div
                      className={`flex flex-wrap items-center gap-1 transition ${
                        someSelected ? "opacity-100" : "opacity-45"
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!someSelected || pending}
                        onClick={() => runSetStatus("PUBLISHED", "Published")}
                        className="lab-pill lab-pill-sm lab-pill-solid disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Publish
                      </button>
                      <button
                        type="button"
                        disabled={!someSelected || pending}
                        onClick={() =>
                          runSetStatus("DRAFT", "Unpublished (draft)")
                        }
                        className="lab-pill lab-pill-sm lab-pill-ghost text-[#fcd34d] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Unpublish
                      </button>
                      <button
                        type="button"
                        disabled={!someSelected || pending}
                        onClick={() =>
                          runSetStatus("REVIEW", "Marked for review")
                        }
                        className="lab-pill lab-pill-sm lab-pill-ghost text-[#c5d4ff] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Review
                      </button>
                      <button
                        type="button"
                        disabled={!someSelected || pending}
                        onClick={() => runSetStatus("ARCHIVED", "Archived")}
                        className="lab-pill lab-pill-sm lab-pill-ghost disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Archive
                      </button>
                      <button
                        type="button"
                        disabled={!someSelected || pending}
                        onClick={runDeleteSelected}
                        className="lab-pill lab-pill-sm lab-pill-ghost text-[#fb7185] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {pending ? "…" : "Delete"}
                      </button>
                    </div>

                    <span
                      className="mx-0.5 hidden h-5 w-px bg-slate-200 sm:block"
                      aria-hidden
                    />

                    <button
                      type="button"
                      disabled={!filtered.length || pending}
                      onClick={runDeleteFiltered}
                      className="lab-pill lab-pill-sm lab-pill-ghost text-[#fb7185] disabled:cursor-not-allowed disabled:opacity-40"
                      title="Deletes only problems matching the current filters"
                    >
                      Delete filtered
                    </button>

                    <button
                      type="button"
                      disabled={!problems.length || pending}
                      onClick={() => {
                        setConfirmNuke((v) => !v);
                        setNukeText("");
                        setDeleteError(null);
                      }}
                      className="lab-pill lab-pill-sm lab-pill-ghost ml-auto text-[#fb7185] disabled:opacity-40"
                    >
                      {confirmNuke ? "Cancel wipe" : "Wipe all…"}
                    </button>
                  </div>

                  {confirmNuke && (
                    <div className="border-t border-rose-400/25 bg-rose-500/10 px-3 py-2.5 sm:px-3.5 ml-step-in">
                      <p className="text-xs text-[#fb7185]">
                        Permanently remove{" "}
                        <strong>all {problems.length}</strong> problems. Type{" "}
                        <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[10px] text-[color:var(--lab-ink)]">
                          DELETE ALL
                        </code>
                        .
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <input
                          value={nukeText}
                          onChange={(e) => setNukeText(e.target.value)}
                          placeholder="DELETE ALL"
                          className="w-36 rounded-md border border-rose-300 px-2 py-1 font-mono text-xs"
                          disabled={pending}
                        />
                        <button
                          type="button"
                          disabled={pending || nukeText !== "DELETE ALL"}
                          onClick={runDeleteAll}
                          className="btn-live rounded-md bg-rose-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-600 disabled:opacity-40"
                        >
                          {pending ? "Wiping…" : "Wipe bank"}
                        </button>
                      </div>
                    </div>
                  )}

                  {(deleteMsg || deleteError) && (
                    <p
                      className={`border-t border-slate-100 px-3 py-2 text-xs sm:px-3.5 ml-step-in ${
                        deleteError
                          ? "bg-rose-500/15 text-[#fb7185]"
                          : "bg-emerald-500/15 text-[#6ee7b7]"
                      }`}
                    >
                      {deleteError || deleteMsg}
                    </p>
                  )}
                </>
              )}

              {dockShown === "problem" && (
                <div className="p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-sans text-base font-semibold text-[color:var(--lab-ink)]">
                      New question
                    </h2>
                    <button
                      type="button"
                      className="btn-live font-sans text-sm text-slate-500 hover:text-slate-800"
                      onClick={() => setDock(null)}
                    >
                      Close
                    </button>
                  </div>
                  <form
                    action={createProblem}
                    className="grid gap-3 sm:grid-cols-2"
                  >
                    <input type="hidden" name="goToEditor" value="1" />
                    <select
                      name="contest"
                      value={newContest}
                      onChange={(e) => setNewContest(e.target.value)}
                      className="rounded-xl border px-3 py-2 font-sans text-sm"
                    >
                      {hosted.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      name="topic"
                      value={newTopic}
                      onChange={(e) => setNewTopic(e.target.value)}
                      placeholder="Topic (e.g. Geometry)"
                      className="rounded-xl border px-3 py-2 font-sans text-sm"
                    />
                    <select
                      name="answerType"
                      value={newAnswerType}
                      onChange={(e) => setNewAnswerType(e.target.value)}
                      className="rounded-xl border px-3 py-2 font-sans text-sm sm:col-span-2"
                    >
                      <option value="MULTIPLE_CHOICE">Multiple choice</option>
                      <option value="NUMBER">Number</option>
                      <option value="EXPRESSION">Expression</option>
                      <option value="TEXT">Text</option>
                    </select>
                    <textarea
                      name="promptMd"
                      value={newPrompt}
                      onChange={(e) => setNewPrompt(e.target.value)}
                      rows={3}
                      placeholder="Optional starter prompt — finish in the editor, or invent with Grok"
                      className="rounded-xl border px-3 py-2 font-mono text-xs sm:col-span-2"
                    />
                    <div className="grid items-center gap-3 sm:col-span-2 sm:grid-cols-2">
                      <div className="flex items-center">
                        <button
                          type="submit"
                          disabled={genLoading}
                          className="lab-pill lab-pill-solid font-sans disabled:opacity-50"
                        >
                          Start blank
                        </button>
                      </div>
                      <ApiCostInline
                        title={
                          newPrompt.trim()
                            ? "Build from starter"
                            : "Invent with Grok"
                        }
                        description={
                          newPrompt.trim()
                            ? "Expands your starter into a full draft and opens the editor."
                            : "Writes a full draft from contest, topic & type, then opens the editor."
                        }
                        action={
                          <ApiCostButton
                            disabled={genLoading}
                            onClick={() => void createWithGrok()}
                            className="!px-3 !py-1.5 font-sans text-xs"
                          >
                            {genLoading
                              ? "Writing…"
                              : newPrompt.trim()
                                ? "Send"
                                : "Invent"}
                          </ApiCostButton>
                        }
                      />
                    </div>
                    {genError && (
                      <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 font-sans text-sm text-[#fb7185] sm:col-span-2">
                        {genError}
                      </p>
                    )}
                  </form>
                </div>
              )}

              {dockShown === "shortcut" && (
                <div className="p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-sans text-base font-semibold text-[color:var(--lab-ink)]">
                      New shortcut
                    </h2>
                    <button
                      type="button"
                      className="btn-live font-sans text-sm text-slate-500 hover:text-slate-800"
                      onClick={() => setDock(null)}
                    >
                      Close
                    </button>
                  </div>
                  <form action={createShortcut} className="space-y-2 text-sm">
                    <select
                      name="contest"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    >
                      {hosted.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      name="topic"
                      placeholder="Topic"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <input
                      name="title"
                      required
                      placeholder="Title"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <textarea
                      name="bodyMd"
                      required
                      rows={3}
                      placeholder="Body markdown"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <button
                      type="submit"
                      className="btn-live rounded-xl bg-teal-600 px-4 py-2 font-sans font-semibold text-white"
                    >
                      Add shortcut
                    </button>
                  </form>
                </div>
              )}

              {dockShown === "video" && (
                <div className="p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-sans text-base font-semibold text-[color:var(--lab-ink)]">
                      New video / link
                    </h2>
                    <button
                      type="button"
                      className="btn-live font-sans text-sm text-slate-500 hover:text-slate-800"
                      onClick={() => setDock(null)}
                    >
                      Close
                    </button>
                  </div>
                  <form action={createVideo} className="space-y-2 text-sm">
                    <select
                      name="contest"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    >
                      {hosted.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      name="topic"
                      placeholder="Topic"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <input
                      name="title"
                      required
                      placeholder="Title"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <input
                      name="url"
                      required
                      placeholder="https://..."
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <input
                      name="description"
                      placeholder="Description"
                      className="w-full rounded-xl border px-3 py-2 font-sans"
                    />
                    <button
                      type="submit"
                      className="btn-live rounded-xl bg-slate-900 px-4 py-2 font-sans font-semibold text-white"
                    >
                      Add link
                    </button>
                  </form>
                </div>
              )}
            </div>
              ) : null}
            </div>
          </div>
      </PageHero>

      {/* Sources — uploaded packets (same well style as problem list) */}
      {sourcesOpen && (
        <div className="studio-well ml-step-in">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Sources
              </p>
              <p className="text-[11px] text-slate-500">
                Study packets imported into the bank
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/instructor/import"
                className="text-[11px] font-semibold text-[#c5d4ff] hover:underline"
              >
                Import more →
              </Link>
              <button
                type="button"
                onClick={() => setSourcesOpen(false)}
                className="lab-pill lab-pill-sm lab-pill-ghost"
              >
                Close
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {uploads.map((u) => (
              <button
                type="button"
                key={u.id}
                onClick={() => {
                  router.push(`/instructor/content?job=${encodeURIComponent(u.id)}`);
                }}
                className="card-live w-full rounded-xl border border-white/10 bg-white/[0.04] p-4 text-left hover:border-[rgba(77,138,255,0.4)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate font-semibold text-[color:var(--lab-ink)]"
                      title={u.fileName}
                    >
                      {u.fileName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {u.contest.replace(/_/g, " ")}
                      {u.sourceMeet ? ` · ${u.sourceMeet}` : ""}
                      {u.sourceYear ? ` ${u.sourceYear}` : ""}
                      {" · "}
                      {new Date(u.createdAt).toLocaleString()}
                      {u.uploader ? ` · ${u.uploader}` : ""}
                      <span className="ml-1 font-medium text-indigo-600">
                        · open questions →
                      </span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${uploadStatusTone(
                      u.status
                    )}`}
                  >
                    {u.status.replace(/_/g, " ")}
                  </span>
                </div>
                {u.status === "FAILED" && u.errorMessage ? (
                  <p className="mt-2 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-[#fb7185]">
                    {u.errorMessage}
                  </p>
                ) : null}
              </button>
            ))}
            {!uploads.length && (
              <p className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-[color:var(--lab-dim)]">
                No source packets yet.{" "}
                <Link
                  href="/instructor/import"
                  className="font-medium text-indigo-600 hover:underline"
                >
                  Import a PDF
                </Link>
              </p>
            )}
          </div>
        </div>
      )}

      {jobScope && (
        <div className="rounded-xl border border-[rgba(77,138,255,0.28)] bg-[rgba(77,138,255,0.12)] px-4 py-3 text-sm text-[#c5d4ff]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold">
                Filtered to packet:{" "}
                <span className="font-mono text-xs sm:text-sm">
                  {jobScope.fileName}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-indigo-900/75">
                {jobScope.contest.replace(/_/g, " ")}
                {jobScope.sourceMeet ? ` · ${jobScope.sourceMeet}` : ""}
                {jobScope.sourceYear != null ? ` ${jobScope.sourceYear}` : ""}
                {jobScope.problemIds.length
                  ? ` · ${jobScope.problemIds.length} linked question${jobScope.problemIds.length === 1 ? "" : "s"}`
                  : " · matching meet/year (no draft ids on job)"}
                {" · "}
                {filtered.length} shown
              </p>
            </div>
            <button
              type="button"
              className="lab-pill lab-pill-sm lab-pill-ghost shrink-0"
              onClick={() => {
                setJobScope(null);
                setContest("ALL");
                setStatus("ALL");
                setImageFilter("ALL");
                setQ("");
                setTopic("ALL");
                router.replace("/instructor/content");
              }}
            >
              Clear packet filter
            </button>
          </div>
        </div>
      )}

      {/* Problem list — darker well so white cards pop */}
      <div className="studio-well">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Problems
          </p>
          <p className="text-[11px] tabular-nums text-slate-500">
            {filtered.length} shown
          </p>
        </div>
        <div className="space-y-2">
        {filtered.map((p) => {
          const isOn = selected.has(p.id);
          return (
            <div
              key={p.id}
              className={`card-live flex gap-3 rounded-xl border p-4 ${
                isOn
                  ? "border-[rgba(77,138,255,0.45)] bg-[rgba(77,138,255,0.16)]"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <label className="flex shrink-0 cursor-pointer items-start pt-0.5">
                <input
                  type="checkbox"
                  checked={isOn}
                  onChange={() => toggleOne(p.id)}
                  disabled={pending}
                  className="h-3 w-3 rounded border-slate-300 text-indigo-600 focus:ring-1 focus:ring-indigo-500"
                  aria-label={`Select problem ${p.sourceProblemNumbers || p.id.slice(0, 8)}`}
                />
              </label>
              <Link
                href={problemEditorHref(
                  p.id,
                  jobScope
                    ? `/instructor/content?job=${encodeURIComponent(jobScope.jobId)}`
                    : "/instructor/content"
                )}
                className="min-w-0 flex-1"
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5">
                    {p.contest.replace(/_/g, " ")}
                  </span>
                  <span>{p.topic || "General"}</span>
                  <span>·</span>
                  <span
                    className={
                      p.status === "PUBLISHED"
                        ? "text-emerald-700"
                        : p.status === "DRAFT"
                          ? "text-amber-700"
                          : "text-slate-500"
                    }
                  >
                    {p.status}
                  </span>
                  <span>·</span>
                  <span>d{p.difficulty}</span>
                  <span>·</span>
                  <span>{p.answerType}</span>
                  {p.sourceProblemNumbers && (
                    <>
                      <span>·</span>
                      <span>#{p.sourceProblemNumbers}</span>
                    </>
                  )}
                  {!!p.imageUrls?.length && (
                    <>
                      <span>·</span>
                      <span className="text-indigo-600">
                        {p.imageUrls.length} image
                        {p.imageUrls.length === 1 ? "" : "s"}
                      </span>
                    </>
                  )}
                  <span className="ml-auto normal-case text-indigo-600">
                    Edit →
                  </span>
                </div>
                {!!p.imageUrls?.length && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {p.imageUrls.map((src) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={src}
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="max-h-28 max-w-[12rem] object-contain"
                      />
                    ))}
                  </div>
                )}
                <div className="mt-2 max-h-[4.5rem] overflow-hidden text-sm text-slate-800 [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
                  <MathText className="prose-sm text-sm">{p.promptMd}</MathText>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Ans: {p.canonicalAnswer || "—"}
                  {p.sourceMeet ? ` · ${p.sourceMeet}` : ""}
                  {p.sourceYear ? ` ${p.sourceYear}` : ""}
                  {" · "}
                  {new Date(p.updatedAt).toLocaleString()}
                </p>
              </Link>
            </div>
          );
        })}
        {!filtered.length && (
          <p className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-[color:var(--lab-dim)]">
            No problems match your filters.
          </p>
        )}
        </div>
      </div>
    </PageShell>
  );
}
