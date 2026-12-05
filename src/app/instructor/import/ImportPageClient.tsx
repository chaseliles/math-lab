"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MathText } from "@/components/math/MathText";
import { CONTEST_LIST, CONTESTS } from "@/lib/contests";
import type { ContestType } from "@prisma/client";
import {
  contestLabel,
  parseImportFilename,
  type ParsedImportFilename,
} from "@/lib/import-filename";
import { ImportProgress } from "@/components/ui/ImportProgress";
import { IMPORT_STEPS, type ImportDraft } from "@/lib/import-progress";
import { ApiCostButton, ApiCostPanel } from "@/components/ai/ApiCostPanel";
import {
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import { useImportJob } from "@/components/import/ImportJobProvider";
import { ImageAssignPanel } from "@/components/import/ImageAssignPanel";
import { problemEditorHref } from "@/lib/utils";
import { getProblemReviewSnapshot } from "@/lib/instructor-actions";

const ACCEPT =
  ".pdf,.txt,.md,application/pdf,text/plain,text/markdown";

export type PriorImportPacket = {
  id: string;
  fileName: string;
  contest: string;
  status: string;
  sourceMeet: string;
  sourceYear: number | null;
  createdAt: string;
  errorMessage: string;
  uploader: string;
  draftCount: number;
};

function statusLabel(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "Published / done";
    case "READY_FOR_REVIEW":
      return "Needs review";
    case "PROCESSING":
      return "Processing";
    case "PENDING":
      return "Pending";
    case "FAILED":
      return "Failed";
    default:
      return status;
  }
}

function statusTone(status: string): string {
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

function contestShort(contest: string): string {
  return (
    CONTEST_LIST.find((c) => c.id === contest)?.name ||
    contest.replace(/_/g, " ")
  );
}

export function ImportPageClient({
  priorPackets = [],
  hosted = CONTEST_LIST,
  courses = [],
}: {
  priorPackets?: PriorImportPacket[];
  hosted?: { id: ContestType; name: string }[];
  courses?: { id: string; title: string }[];
}) {
  const router = useRouter();
  const job = useImportJob();
  const {
    phase,
    isBusy: loading,
    stepStatuses,
    activeDetail,
    percent,
    error,
    warnings,
    jobId,
    drafts,
    meta,
    message,
    fileName: jobFileName,
    needsImageAssign,
    startImport,
    cancelImport,
    clearJob,
    setDrafts,
    setMessage,
    setError,
    setMeta,
    markImageAssignDone,
  } = job;

  const [contest, setContest] = useState<ContestType>(
    hosted[0]?.id || "MATHEMATICS"
  );
  const [courseId, setCourseId] = useState(courses[0]?.id || "");
  const [sourceYear, setSourceYear] = useState("2025");
  const [sourceMeet, setSourceMeet] = useState("Invitational A");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showFormAgain, setShowFormAgain] = useState(false);
  const [parsedFromName, setParsedFromName] =
    useState<ParsedImportFilename | null>(null);
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [packetFilter, setPacketFilter] = useState("");
  const [packetContestFilter, setPacketContestFilter] = useState("ALL");
  const [showAllPackets, setShowAllPackets] = useState(false);
  /** Collapse “already imported” once a job has finished so review stays top focus */
  const [packetsExpanded, setPacketsExpanded] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const topics = CONTESTS[contest].topics;
  const formCollapsed = loading && !showFormAgain;

  // Refresh the "already imported" list after a job finishes; collapse it so drafts dominate
  useEffect(() => {
    if (phase === "complete") {
      router.refresh();
      setPacketsExpanded(false);
    }
  }, [phase, router]);

  // Also collapse when we already have draft results loaded (return visit)
  useEffect(() => {
    if (drafts.length > 0 && phase === "complete") {
      setPacketsExpanded(false);
    }
  }, [drafts.length, phase]);

  // After editing a problem, land back on the same draft card and refresh its text
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash.startsWith("draft-")) return;
    const problemId = hash.slice("draft-".length);
    if (!problemId) return;

    let cancelled = false;
    void (async () => {
      const snap = await getProblemReviewSnapshot(problemId);
      if (cancelled || !snap) return;
      setDrafts((prev) =>
        prev.map((d) =>
          d.problemId === problemId
            ? {
                ...d,
                promptMd: snap.promptMd,
                solutionMd: snap.solutionMd,
                wikiMd: snap.wikiMd,
                topic: snap.topic || d.topic,
                answerType: snap.answerType || d.answerType,
                canonicalAnswer: snap.canonicalAnswer,
                sourceNumbers: snap.sourceNumbers || d.sourceNumbers,
                stemGroupId: snap.stemGroupId || d.stemGroupId,
                imageUrls: snap.imageUrls,
                difficulty: snap.difficulty ?? d.difficulty,
              }
            : d
        )
      );
      // Scroll after state paint
      window.setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add("ring-2", "ring-indigo-400", "ring-offset-2");
          window.setTimeout(() => {
            el.classList.remove("ring-2", "ring-indigo-400", "ring-offset-2");
          }, 2200);
        }
      }, 60);
    })();

    return () => {
      cancelled = true;
    };
  }, [drafts.length, setDrafts]);

  const priorByName = useMemo(() => {
    const map = new Map<string, PriorImportPacket>();
    for (const p of priorPackets) {
      map.set(p.fileName.trim().toLowerCase(), p);
    }
    return map;
  }, [priorPackets]);

  const matchingPrior = useMemo(() => {
    if (!file) return null;
    return priorByName.get(file.name.trim().toLowerCase()) || null;
  }, [file, priorByName]);

  const filteredPackets = useMemo(() => {
    const q = packetFilter.trim().toLowerCase();
    return priorPackets.filter((p) => {
      if (packetContestFilter !== "ALL" && p.contest !== packetContestFilter) {
        return false;
      }
      if (!q) return true;
      const hay = `${p.fileName} ${p.sourceMeet} ${p.sourceYear ?? ""} ${p.uploader}`.toLowerCase();
      return hay.includes(q);
    });
  }, [priorPackets, packetFilter, packetContestFilter]);

  const visiblePackets = showAllPackets
    ? filteredPackets
    : filteredPackets.slice(0, 12);

  const groups = useMemo(() => {
    const map = new Map<string, ImportDraft[]>();
    for (const d of drafts) {
      const t = d.topic || "Other";
      const list = map.get(t) || [];
      list.push(d);
      map.set(t, list);
    }
    const ordered: { topic: string; items: ImportDraft[] }[] = [];
    for (const t of topics) {
      const items = map.get(t);
      if (items?.length) ordered.push({ topic: t, items });
    }
    for (const [t, items] of map) {
      if (!topics.includes(t)) ordered.push({ topic: t, items });
    }
    return ordered;
  }, [drafts, topics]);

  const applyParsedFilename = useCallback((name: string) => {
    const parsed = parseImportFilename(name);
    setParsedFromName(parsed);
    if (parsed.contest) setContest(parsed.contest);
    if (parsed.sourceYear) setSourceYear(parsed.sourceYear);
    if (parsed.sourceMeet) setSourceMeet(parsed.sourceMeet);
    setAwaitingConfirm(true);
    return parsed;
  }, []);

  const assignFile = useCallback(
    (f: File | null) => {
      if (!f) {
        setFile(null);
        setParsedFromName(null);
        setAwaitingConfirm(false);
        return;
      }
      const ok =
        f.type === "application/pdf" ||
        f.name.toLowerCase().endsWith(".pdf") ||
        f.name.toLowerCase().endsWith(".txt") ||
        f.name.toLowerCase().endsWith(".md") ||
        f.type.startsWith("text/");
      if (!ok) {
        setError("Please drop a PDF, .txt, or .md file.");
        return;
      }
      if (f.size > 25 * 1024 * 1024) {
        setError("File must be under 25MB.");
        return;
      }
      setError(null);
      setFile(f);
      applyParsedFilename(f.name);
    },
    [applyParsedFilename, setError]
  );

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    assignFile(f);
  }

  function confirmAndImport() {
    setAwaitingConfirm(false);
    setShowFormAgain(false);
    void startImport({
      contest,
      sourceYear,
      sourceMeet,
      text,
      file,
      courseId,
    });
  }

  function clearAll() {
    clearJob();
    setContest(hosted[0]?.id || "MATHEMATICS");
    setSourceYear("2025");
    setSourceMeet("Invitational A");
    setText("");
    setFile(null);
    setDragOver(false);
    setShowPreview(false);
    setShowFormAgain(false);
    setParsedFromName(null);
    setAwaitingConfirm(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function publish() {
    if (!jobId) return;
    if (needsImageAssign) {
      const ok = window.confirm(
        "Some packet figures are still unassigned. Publish drafts anyway?\n\nYou can attach diagrams later in Content Studio."
      );
      if (!ok) return;
    }
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch(`/api/import/${jobId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drafts }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publish failed");
      const n = data.published ?? data.created ?? 0;
      if (!n) {
        setError(
          "No problems were published. Drafts may belong to another account, or they were already published. Open Content Studio → Drafts to check."
        );
        return;
      }
      setMessage(
        `Published ${n} problem${n === 1 ? "" : "s"}. Open Content studio to review the bank.`
      );
      // Clear figure-review gate so UI doesn’t keep nagging after publish
      if (needsImageAssign) markImageAssignDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setPublishing(false);
    }
  }

  function updateDraftTopic(index: number, topic: string) {
    setDrafts((prev) =>
      prev.map((d, i) => (i === index ? { ...d, topic } : d))
    );
  }

  function draftIndex(d: ImportDraft): number {
    return drafts.indexOf(d);
  }

  const showProgress =
    loading ||
    Object.values(stepStatuses).some(
      (s) => s === "done" || s === "error" || s === "active"
    );

  const displayFileName = file?.name || jobFileName || meta?.fileName;

  return (
    <PageShell>
      <PageHero
        accent="ai"
        badge="Content"
        title="Import"
        titleAccent="Materials"
        description="Drop a PDF or paste text — contest packets, worksheets, or quizzes. Import keeps running if you leave this page; watch progress under the top menu. Questions, diagrams, and topics are drafted for review."
        actions={
          <HeroActions>
            <HeroActionLink href="/instructor/content" icon="→">
              Content Studio
            </HeroActionLink>
          </HeroActions>
        }
      />

      {loading && (
        <p className="rounded-xl border border-[rgba(77,138,255,0.28)] bg-[rgba(77,138,255,0.12)] px-4 py-3 text-sm text-[#c5d4ff]">
          <strong>You can leave this page.</strong> Import continues in the
          background; a progress bar stays under the top menu. Return here to
          review drafts and assign figures.
        </p>
      )}

      {/* Packets already in the system — collapsed after import so review stays primary */}
      <section className="studio-well !p-0">
        <button
          type="button"
          onClick={() => setPacketsExpanded((v) => !v)}
          className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-white/[0.04] sm:px-5"
        >
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[color:var(--lab-ink)]">
              Already in the system
              {priorPackets.length > 0 && (
                <span className="ml-2 text-sm font-semibold text-slate-500">
                  ({priorPackets.length})
                </span>
              )}
            </h2>
            {!packetsExpanded && (
              <p className="mt-0.5 text-xs text-slate-500">
                Click to expand prior imports · open a row for Content Studio
              </p>
            )}
          </div>
          <span className="lab-pill lab-pill-sm lab-pill-ghost shrink-0">
            {packetsExpanded ? "Minimize" : "Expand"}
          </span>
        </button>

        {packetsExpanded && (
          <div className="border-t border-slate-100 px-4 pb-5 pt-3 sm:px-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm text-slate-600">
                PDF packets previously imported. Click a row to open Content
                Studio with that packet&apos;s questions.
              </p>
              <Link
                href="/instructor/content"
                className="btn-live text-sm font-semibold text-indigo-600 hover:underline"
              >
                Open in Content Studio →
              </Link>
            </div>

            {priorPackets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-[color:var(--lab-dim)]">
                No import jobs yet. Drop a packet below to create the first one.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="relative min-w-[12rem] flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      ⌕
                    </span>
                    <input
                      value={packetFilter}
                      onChange={(e) => setPacketFilter(e.target.value)}
                      placeholder="Search file name, meet, year…"
                      className="w-full rounded-xl border border-white/10 bg-[#0b0b10] py-2 pl-9 pr-3 text-sm text-[color:var(--lab-ink)] outline-none focus:border-[rgba(77,138,255,0.45)]"
                    />
                  </label>
                  <select
                    value={packetContestFilter}
                    onChange={(e) => setPacketContestFilter(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-sm font-medium text-[color:var(--lab-ink)]"
                  >
                    <option value="ALL">All contests</option>
                    {hosted.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/[0.04] text-xs font-semibold uppercase tracking-wide text-[color:var(--lab-faint)]">
                      <tr>
                        <th className="px-3 py-2.5">File</th>
                        <th className="hidden px-3 py-2.5 sm:table-cell">
                          Contest
                        </th>
                        <th className="hidden px-3 py-2.5 md:table-cell">
                          Meet / year
                        </th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="hidden px-3 py-2.5 lg:table-cell">
                          Drafts
                        </th>
                        <th className="hidden px-3 py-2.5 xl:table-cell">
                          When
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visiblePackets.map((p) => (
                        <tr
                          key={p.id}
                          role="link"
                          tabIndex={0}
                          onClick={() =>
                            router.push(
                              `/instructor/content?job=${encodeURIComponent(p.id)}`
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              router.push(
                                `/instructor/content?job=${encodeURIComponent(p.id)}`
                              );
                            }
                          }}
                          className="cursor-pointer transition hover:bg-[rgba(77,138,255,0.16)] focus-visible:bg-[rgba(77,138,255,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[rgba(77,138,255,0.45)]"
                          title={
                            p.errorMessage ||
                            `Open Content Studio filtered to ${p.fileName}`
                          }
                        >
                          <td className="max-w-[14rem] px-3 py-2.5 sm:max-w-xs">
                            <p
                              className="truncate font-medium text-[color:var(--lab-ink)]"
                              title={p.fileName}
                            >
                              {p.fileName}
                            </p>
                            <p className="text-xs text-slate-500 sm:hidden">
                              {contestShort(p.contest)}
                              {p.sourceMeet ? ` · ${p.sourceMeet}` : ""}
                              {p.sourceYear != null ? ` ${p.sourceYear}` : ""}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-indigo-600">
                              Open questions →
                            </p>
                          </td>
                          <td className="hidden px-3 py-2.5 text-slate-700 sm:table-cell">
                            {contestShort(p.contest)}
                          </td>
                          <td className="hidden px-3 py-2.5 text-slate-600 md:table-cell">
                            {p.sourceMeet || "—"}
                            {p.sourceYear != null ? ` · ${p.sourceYear}` : ""}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTone(p.status)}`}
                            >
                              {statusLabel(p.status)}
                            </span>
                          </td>
                          <td className="hidden px-3 py-2.5 tabular-nums text-slate-700 lg:table-cell">
                            {p.draftCount}
                          </td>
                          <td className="hidden px-3 py-2.5 text-xs text-slate-500 xl:table-cell">
                            {new Date(p.createdAt).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                            <span className="block text-slate-400">
                              {p.uploader}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {filteredPackets.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-3 py-6 text-center text-sm text-slate-500"
                          >
                            No packets match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {filteredPackets.length > 12 && (
                  <button
                    type="button"
                    onClick={() => setShowAllPackets((v) => !v)}
                    className="btn-live mt-3 text-sm font-semibold text-indigo-600 hover:underline"
                  >
                    {showAllPackets
                      ? "Show fewer"
                      : `Show all ${filteredPackets.length} packets`}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Upload form — collapses while importing */}
      <div
        className={`ml-collapse ${
          formCollapsed ? "ml-collapse-closed" : "ml-collapse-open"
        }`}
      >
        <div className="ml-collapse-inner">
          <div className="studio-well space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-[color:var(--lab-ink)]">
                Packet settings
              </p>
              <button
                type="button"
                onClick={clearAll}
                disabled={loading}
                className="btn-live text-sm font-medium text-slate-500 hover:text-rose-600 disabled:opacity-40"
              >
                Clear all
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                  Course
                </span>
                {courses.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/15 px-3 py-2 text-sm text-[color:var(--lab-dim)]">
                    No course yet.{" "}
                    <Link href="/instructor/courses" className="underline">
                      Set up the class
                    </Link>
                  </p>
                ) : (
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-sm text-[color:var(--lab-ink)] focus:border-[rgba(77,138,255,0.45)] focus:outline-none"
                    disabled={loading}
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                  Contest
                </span>
                <select
                  value={contest}
                  onChange={(e) =>
                    setContest(e.target.value as ContestType)
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-sm text-[color:var(--lab-ink)] focus:border-[rgba(77,138,255,0.45)] focus:outline-none"
                  disabled={loading}
                >
                  {hosted.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                  Year
                </span>
                <input
                  value={sourceYear}
                  onChange={(e) => setSourceYear(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-sm text-[color:var(--lab-ink)] focus:border-[rgba(77,138,255,0.45)] focus:outline-none"
                  disabled={loading}
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-[color:var(--lab-dim)]">
                  Meet
                </span>
                <input
                  value={sourceMeet}
                  onChange={(e) => setSourceMeet(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b10] px-3 py-2 text-sm text-[color:var(--lab-ink)] focus:border-[rgba(77,138,255,0.45)] focus:outline-none"
                  placeholder="Invitational A, District…"
                  disabled={loading}
                />
              </label>
            </div>

            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragOver(false);
              }}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed px-6 py-12 text-center transition duration-200 ${
                dragOver
                  ? "border-[rgba(77,138,255,0.55)] bg-[rgba(77,138,255,0.16)]"
                  : "border-white/15 bg-white/[0.04] hover:border-[rgba(77,138,255,0.4)] hover:bg-white/[0.06]"
              } ${loading ? "pointer-events-none opacity-60" : ""}`}
            >
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  assignFile(f);
                }}
              />
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.06] text-2xl">
                📄
              </div>
              <p className="text-base font-semibold text-[color:var(--lab-ink)]">
                {dragOver
                  ? "Drop PDF to detect contest / year / meet"
                  : "Drag & drop a PDF here"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Packets, worksheets, or quizzes. Filename like{" "}
                <span className="font-mono text-slate-600">
                  Science_SM_A_26.pdf
                </span>{" "}
                auto-fills contest / year / meet · max 25MB
              </p>
              {file && (
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[rgba(77,138,255,0.16)] px-3 py-1 text-sm font-medium text-[#c5d4ff]">
                  {file.name}
                  <span className="text-xs font-normal text-indigo-700">
                    ({(file.size / 1024).toFixed(0)} KB)
                  </span>
                  <button
                    type="button"
                    className="btn-live text-indigo-600 hover:underline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      setParsedFromName(null);
                      setAwaitingConfirm(false);
                    }}
                  >
                    remove
                  </button>
                </p>
              )}
              {matchingPrior && (
                <p
                  className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-left text-sm text-[#fcd34d]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <strong>Already imported:</strong> a packet named{" "}
                  <span className="font-mono text-xs">{matchingPrior.fileName}</span>{" "}
                  is in the system (
                  {statusLabel(matchingPrior.status)}
                  {matchingPrior.sourceMeet
                    ? ` · ${matchingPrior.sourceMeet}`
                    : ""}
                  {matchingPrior.sourceYear != null
                    ? ` ${matchingPrior.sourceYear}`
                    : ""}
                  , {matchingPrior.draftCount} draft
                  {matchingPrior.draftCount === 1 ? "" : "s"}). Re-import only if
                  you intend to create another set of drafts.
                </p>
              )}
            </div>

            {file && awaitingConfirm && parsedFromName && (
              <div
                className={`rounded-xl border px-4 py-3 text-sm ${
                  parsedFromName.confidence === "full"
                    ? "border-[rgba(77,138,255,0.35)] bg-[rgba(77,138,255,0.12)]"
                    : parsedFromName.confidence === "partial"
                      ? "border-amber-400/30 bg-amber-500/10"
                      : "border-white/10 bg-white/[0.04]"
                }`}
              >
                <p className="font-semibold text-[color:var(--lab-ink)]">
                  {parsedFromName.confidence === "full"
                    ? "Detected from filename — confirm before import"
                    : parsedFromName.confidence === "partial"
                      ? "Partially detected from filename — check fields"
                      : "Could not parse filename — set contest, year, and meet"}
                </p>
                <ul className="mt-2 space-y-1 text-slate-700">
                  <li>
                    <span className="text-slate-500">Contest:</span>{" "}
                    <strong>
                      {parsedFromName.contest
                        ? contestLabel(parsedFromName.contest)
                        : "—"}
                    </strong>
                  </li>
                  <li>
                    <span className="text-slate-500">Meet:</span>{" "}
                    <strong>
                      {parsedFromName.sourceMeet ?? "—"}
                      {parsedFromName.meetCode
                        ? ` (${parsedFromName.meetCode})`
                        : ""}
                    </strong>
                  </li>
                  <li>
                    <span className="text-slate-500">Year:</span>{" "}
                    <strong>{parsedFromName.sourceYear ?? "—"}</strong>
                  </li>
                </ul>
                {!!parsedFromName.notes.length && (
                  <ul className="mt-2 text-xs text-amber-800">
                    {parsedFromName.notes.map((n) => (
                      <li key={n}>• {n}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  Codes: A/B = Invitational · D = District · R = Regional · S =
                  State. Edit the fields above if anything looks wrong, then
                  confirm. You can leave this page after import starts.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={confirmAndImport}
                    disabled={loading}
                    className="lab-pill lab-pill-solid disabled:opacity-50"
                  >
                    Confirm & start import
                  </button>
                  <button
                    type="button"
                    onClick={() => setAwaitingConfirm(false)}
                    className="lab-pill lab-pill-ghost"
                  >
                    Edit fields only
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    disabled={loading}
                    className="lab-pill lab-pill-ghost text-[#fb7185] disabled:opacity-50"
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}

            <details className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm">
              <summary className="cursor-pointer font-medium text-[color:var(--lab-ink)]">
                Optional: paste extra text / answer key
              </summary>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                placeholder="Optional supplement if the key is separate…"
                className="mt-3 w-full rounded-xl border px-3 py-2 font-mono text-xs"
                disabled={loading}
              />
            </details>
          </div>
        </div>
      </div>

      {!loading && !awaitingConfirm && phase !== "running" && (
        <ApiCostPanel
          title="Extract questions"
          description="Uploads the file and reads it in passes to find questions, keys, and figures. Uses API tokens. You can navigate away — progress stays in the top bar."
        >
          <div className="flex flex-wrap items-center gap-3">
            <ApiCostButton
              disabled={(!file && !text.trim()) || !courseId}
              onClick={() => {
                setShowFormAgain(false);
                void startImport({
                  contest,
                  sourceYear,
                  sourceMeet,
                  text,
                  file,
                  courseId,
                });
              }}
            >
              Extract questions
            </ApiCostButton>
            {file && (
              <span className="text-xs text-slate-400">
                {file.name} ({(file.size / 1024).toFixed(0)} KB)
              </span>
            )}
          </div>
        </ApiCostPanel>
      )}

      {(loading ||
        (showProgress &&
          !drafts.length &&
          !error &&
          Object.values(stepStatuses).some((s) => s !== "pending"))) && (
        <ImportProgress
          fileName={displayFileName}
          steps={IMPORT_STEPS}
          statuses={stepStatuses}
          activeDetail={activeDetail}
          percent={percent}
          onCancel={loading ? cancelImport : undefined}
        />
      )}

      {loading && formCollapsed && (
        <button
          type="button"
          className="btn-live text-sm font-medium text-slate-500 hover:text-indigo-600"
          onClick={() => setShowFormAgain(true)}
        >
          Show upload settings
        </button>
      )}

      {!loading &&
        formCollapsed === false &&
        showProgress &&
        drafts.length > 0 && (
          <button
            type="button"
            className="btn-live text-sm font-medium text-indigo-600 hover:underline"
            onClick={() => clearJob()}
          >
            Import another packet
          </button>
        )}

      {error && (
        <p className="ml-step-in rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-[#fb7185]">
          {error}
        </p>
      )}
      {/* Multipass progress notes stay in the ImportProgress panel — no second
          amber bullet dump (confusing after finish). Only surface real failures. */}
      {!!warnings.length &&
        warnings.some((w) => /fail|error|could not|unable/i.test(w)) && (
          <ul className="ml-step-in rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-[#fcd34d]">
            {warnings
              .filter((w) => /fail|error|could not|unable/i.test(w))
              .map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
          </ul>
        )}
      {message && (
        <p className="ml-step-in rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-[#6ee7b7]">
          {message}
        </p>
      )}

      {jobId && meta && needsImageAssign && (
        <ImageAssignPanel
          jobId={jobId}
          drafts={drafts}
          meta={meta}
          onApplied={({ drafts: d, meta: m, message: msg }) => {
            setDrafts(d);
            setMeta(m);
            setMessage(msg);
            if (
              !(m.draftsNeedingImages?.length || m.orphanImages?.length)
            ) {
              markImageAssignDone();
            }
          }}
        />
      )}

      {meta && (
        <div className="ml-step-in rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm">
          <div className="flex flex-wrap gap-4 text-slate-600">
            <span>
              <strong className="text-[color:var(--lab-ink)]">File:</strong>{" "}
              {meta.fileName || "—"}
            </span>
            {meta.pageCount != null && (
              <span>
                <strong className="text-[color:var(--lab-ink)]">Pages:</strong>{" "}
                {meta.pageCount}
              </span>
            )}
            <span>
              <strong className="text-[color:var(--lab-ink)]">Method:</strong>{" "}
              {meta.extractMethod}
            </span>
            <span>
              <strong className="text-[color:var(--lab-ink)]">Drafts:</strong> {drafts.length}
            </span>
            {meta.imageCount != null && (
              <span>
                <strong className="text-[color:var(--lab-ink)]">Image links:</strong>{" "}
                {meta.imageCount}
              </span>
            )}
            {(meta.duplicatesSkipped || meta.duplicatesFlagged) && (
              <span className="text-amber-800">
                <strong>Duplicates:</strong>{" "}
                {meta.duplicatesSkipped
                  ? `${meta.duplicatesSkipped} skipped`
                  : null}
                {meta.duplicatesSkipped && meta.duplicatesFlagged
                  ? " · "
                  : null}
                {meta.duplicatesFlagged
                  ? `${meta.duplicatesFlagged} similar (kept)`
                  : null}
              </span>
            )}
          </div>
          {!!meta.skippedDuplicates?.length && (
            <details className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2">
              <summary className="cursor-pointer text-xs font-semibold text-amber-900">
                Skipped {meta.skippedDuplicates.length} already in bank
              </summary>
              <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-xs text-amber-950">
                {meta.skippedDuplicates.map((s, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium">
                      #{s.sourceNumbers || "?"}
                    </span>
                    <span className="text-amber-800/80">
                      {(s.promptMd || "").replace(/\s+/g, " ").slice(0, 72)}
                      {(s.promptMd || "").length > 72 ? "…" : ""}
                    </span>
                    {s.problemId && (
                      <Link
                        href={problemEditorHref(
                          s.problemId,
                          "/instructor/import"
                        )}
                        className="btn-live font-semibold text-indigo-700 hover:underline"
                      >
                        open existing
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {meta.byTopic && Object.keys(meta.byTopic).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(meta.byTopic).map(([t, n]) => (
                <span
                  key={t}
                  className="rounded-full bg-[rgba(77,138,255,0.16)] px-3 py-1 text-xs font-semibold text-[#c5d4ff] hover:bg-[rgba(77,138,255,0.24)]"
                >
                  {t}: {n}
                </span>
              ))}
            </div>
          )}
          {meta.extractedPreview && (
            <div className="mt-3">
              <button
                type="button"
                className="btn-live text-xs font-semibold text-indigo-600 hover:underline"
                onClick={() => setShowPreview((v) => !v)}
              >
                {showPreview ? "Hide" : "Show"} local text preview
              </button>
              {showPreview && (
                <pre className="mt-2 max-h-48 overflow-auto rounded-xl bg-[#0b0b10] p-3 font-mono text-[11px] text-[color:var(--lab-dim)]">
                  {meta.extractedPreview}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {!!drafts.length && (
        <div className="space-y-6 ml-step-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[color:var(--lab-ink)]">
                Drafts by category ({drafts.length}
                {meta?.expectedMax ? ` / up to ${meta.expectedMax}` : ""})
              </h2>
              <p className="text-xs text-slate-500">
                Each item is already saved as a DRAFT. Edit to fix mistakes, then
                publish when ready.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/instructor/content?status=DRAFT"
                className="lab-pill lab-pill-ghost"
              >
                Open content studio
              </Link>
              <button
                type="button"
                onClick={() => void publish()}
                disabled={loading || publishing || !jobId || !drafts.length}
                className="lab-pill lab-pill-solid disabled:opacity-50"
              >
                {publishing ? "Publishing…" : "Publish all to bank"}
              </button>
              {needsImageAssign && (
                <p className="w-full text-xs text-amber-800 sm:w-auto">
                  Figures still need assignment above — you can publish anyway
                  (confirm when asked) or skip unassigned figures first.
                </p>
              )}
            </div>
          </div>

          {groups.map((g) => (
            <section key={g.topic} className="space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[color:var(--lab-ink)]">{g.topic}</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {g.items.length}
                </span>
              </div>
              {g.items.map((d) => {
                const idx = draftIndex(d);
                return (
                  <div
                    key={d.problemId || idx}
                    id={d.problemId ? `draft-${d.problemId}` : undefined}
                    className="card-live scroll-mt-28 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <select
                        value={d.topic || g.topic}
                        onChange={(e) => updateDraftTopic(idx, e.target.value)}
                        className="rounded-lg border border-white/10 bg-[#0b0b10] px-2 py-1 text-xs font-semibold normal-case text-[color:var(--lab-ink)]"
                      >
                        {topics.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {d.sourceNumbers && <span>· #{d.sourceNumbers}</span>}
                      {d.stemGroupId && (
                        <span className="rounded bg-violet-50 px-1.5 text-violet-700">
                          stem {d.stemGroupId}
                        </span>
                      )}
                      <span>· {d.answerType || "?"}</span>
                      <span>· ans: {d.canonicalAnswer || "—"}</span>
                      {!!d.imageUrls?.length && (
                        <span className="text-indigo-600">
                          · {d.imageUrls.length} img
                        </span>
                      )}
                      {d.wikiMd && (
                        <span className="text-teal-700">· wiki</span>
                      )}
                      {d.duplicate?.isDuplicate && (
                        <span className="rounded bg-amber-500/15 px-1.5 text-[#fcd34d]">
                          possible duplicate
                        </span>
                      )}
                      {d.problemId && (
                        <Link
                          href={problemEditorHref(
                            d.problemId,
                            `/instructor/import#draft-${d.problemId}`
                          )}
                          className="lab-pill lab-pill-sm lab-pill-solid ml-auto"
                        >
                          Edit problem →
                        </Link>
                      )}
                    </div>
                    {!!d.imageUrls?.length && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {d.imageUrls.map((src) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={src}
                            src={src}
                            alt="Figure"
                            className="max-h-40 rounded-lg border border-white/10 object-contain"
                          />
                        ))}
                      </div>
                    )}
                    <div className="mt-2 text-sm">
                      <MathText>{d.promptMd || ""}</MathText>
                    </div>
                    {d.solutionMd && (
                      <div className="mt-2 text-xs text-slate-500">
                        <MathText>{d.solutionMd}</MathText>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}
    </PageShell>
  );
}
