"use client";

import { useMemo, useState } from "react";
import type {
  ImportDraft,
  ImportGalleryImage,
  ImportMeta,
} from "@/lib/import-progress";

type Assignment = {
  /** Packet question number from the packet (e.g. "12" or "12-13") */
  sourceNumbers: string;
  /** Which draft problemId to attach to (optional if matched by #) */
  problemId: string;
};

export function ImageAssignPanel({
  jobId,
  drafts,
  meta,
  onApplied,
}: {
  jobId: string;
  drafts: ImportDraft[];
  meta: ImportMeta;
  onApplied: (result: {
    drafts: ImportDraft[];
    meta: ImportMeta;
    message: string;
  }) => void;
}) {
  const orphans = meta.orphanImages || [];
  const needing = meta.draftsNeedingImages || [];
  const gallery = meta.imageGallery || [];

  const draftOptions = useMemo(() => {
    return drafts
      .filter((d) => d.problemId)
      .map((d) => ({
        problemId: d.problemId!,
        label: `#${d.sourceNumbers || "?"} · ${(d.topic || "—").slice(0, 24)} · ${(d.promptMd || "").replace(/\s+/g, " ").slice(0, 48)}`,
        sourceNumbers: d.sourceNumbers || "",
      }));
  }, [drafts]);

  // Orphan image → packet # / draft
  const [orphanAssign, setOrphanAssign] = useState<
    Record<string, { sourceNumbers: string; problemId: string }>
  >(() => {
    const init: Record<string, { sourceNumbers: string; problemId: string }> =
      {};
    for (const img of orphans) {
      const suggested = img.suggestedSourceNumbers || "";
      const match = drafts.find(
        (d) =>
          d.problemId &&
          suggested &&
          String(d.sourceNumbers || "").replace(/\s/g, "") ===
            suggested.replace(/\s/g, "")
      );
      init[img.id] = {
        sourceNumbers: suggested,
        problemId: match?.problemId || "",
      };
    }
    return init;
  });

  // Draft needs figure → pick image url
  const [draftImage, setDraftImage] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const d of needing) init[d.problemId] = "";
    return init;
  });

  const [draftNumber, setDraftNumber] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const d of needing) init[d.problemId] = d.sourceNumbers || "";
    return init;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skipOrphans, setSkipOrphans] = useState(false);

  const show =
    orphans.length > 0 || needing.length > 0;
  if (!show) return null;

  function resolveProblemId(
    sourceNumbers: string,
    explicitId: string
  ): string | null {
    if (explicitId) return explicitId;
    const key = sourceNumbers.trim().replace(/\s+/g, "");
    if (!key) return null;
    const hit = drafts.find(
      (d) =>
        d.problemId &&
        String(d.sourceNumbers || "")
          .replace(/\s+/g, "")
          .toLowerCase() === key.toLowerCase()
    );
    return hit?.problemId || null;
  }

  async function apply() {
    setError(null);
    const assignments: Array<{
      imageUrl: string;
      problemId: string;
      sourceNumbers: string;
    }> = [];

    if (!skipOrphans) {
      for (const img of orphans) {
        const a = orphanAssign[img.id];
        if (!a) continue;
        const nums = a.sourceNumbers.trim();
        if (!nums && !a.problemId) continue; // skipped
        const pid = resolveProblemId(nums, a.problemId);
        if (!pid) {
          setError(
            `Image page ${img.page}: no draft matches packet #${nums || "?"} — pick a draft or set the number on a draft first.`
          );
          return;
        }
        assignments.push({
          imageUrl: img.relUrl,
          problemId: pid,
          sourceNumbers: nums,
        });
      }
    }

    for (const d of needing) {
      const url = draftImage[d.problemId];
      if (!url) continue;
      const nums = (draftNumber[d.problemId] || d.sourceNumbers || "").trim();
      assignments.push({
        imageUrl: url,
        problemId: d.problemId,
        sourceNumbers: nums,
      });
    }

    if (!assignments.length && !skipOrphans) {
      setError(
        "Assign at least one figure to a packet question number, or skip unassigned figures."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/import/${jobId}/assign-images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save figure assignments");

      // Merge into local drafts
      const nextDrafts = drafts.map((d) => {
        const hits = assignments.filter((a) => a.problemId === d.problemId);
        if (!hits.length) return d;
        const urls = [...new Set([...(d.imageUrls || []), ...hits.map((h) => h.imageUrl)])];
        const nums =
          hits.find((h) => h.sourceNumbers)?.sourceNumbers || d.sourceNumbers;
        return { ...d, imageUrls: urls, sourceNumbers: nums || d.sourceNumbers };
      });

      const assignedUrls = new Set(assignments.map((a) => a.imageUrl));
      const nextMeta: ImportMeta = {
        ...meta,
        draftsNeedingImages: (meta.draftsNeedingImages || []).filter(
          (d) => !assignments.some((a) => a.problemId === d.problemId)
        ),
        orphanImages: (meta.orphanImages || []).filter(
          (img) => !assignedUrls.has(img.relUrl) && !skipOrphans
        ),
        imageCount: nextDrafts.reduce(
          (n, d) => n + (d.imageUrls?.length || 0),
          0
        ),
      };
      if (skipOrphans) nextMeta.orphanImages = [];

      onApplied({
        drafts: nextDrafts,
        meta: nextMeta,
        message:
          data.message ||
          `Linked ${assignments.length} figure${assignments.length === 1 ? "" : "s"} to packet questions.`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const selectableImages: ImportGalleryImage[] =
    gallery.length > 0
      ? gallery
      : orphans;

  return (
    <div className="studio-well ml-step-in space-y-4 border border-amber-400/30">
      <div>
        <h2 className="text-lg font-medium text-[#fcd34d]">
          Assign packet figures
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-[color:var(--lab-dim,#c8c9ce)]">
          Some diagrams could not be matched automatically. Enter the{" "}
          <strong>question number from the packet</strong> so each figure
          attaches to the right draft (and source # is set if missing).
        </p>
      </div>

      {orphans.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-amber-900">
            Unassigned figures ({orphans.length})
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {orphans.map((img) => {
              const a = orphanAssign[img.id] || {
                sourceNumbers: "",
                problemId: "",
              };
              return (
                <div
                  key={img.id}
                  className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.relUrl}
                    alt={`Page ${img.page} figure`}
                    className="mb-2 max-h-48 w-full rounded-lg border border-white/10 object-contain bg-[#0b0b10]"
                  />
                  <p className="text-xs font-medium text-slate-500">
                    Page {img.page}
                    {img.kind === "embedded" ? ` · figure ${img.index}` : " · full page"}
                  </p>
                  <label className="mt-2 block text-xs font-semibold text-slate-700">
                    Packet question #
                    <input
                      value={a.sourceNumbers}
                      onChange={(e) => {
                        const sourceNumbers = e.target.value;
                        const match = drafts.find(
                          (d) =>
                            d.problemId &&
                            String(d.sourceNumbers || "")
                              .replace(/\s+/g, "")
                              .toLowerCase() ===
                              sourceNumbers.trim().replace(/\s+/g, "").toLowerCase()
                        );
                        setOrphanAssign((prev) => ({
                          ...prev,
                          [img.id]: {
                            sourceNumbers,
                            problemId: match?.problemId || prev[img.id]?.problemId || "",
                          },
                        }));
                      }}
                      placeholder="e.g. 17"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="mt-2 block text-xs font-semibold text-slate-700">
                    Or pick draft
                    <select
                      value={a.problemId}
                      onChange={(e) => {
                        const problemId = e.target.value;
                        const d = drafts.find((x) => x.problemId === problemId);
                        setOrphanAssign((prev) => ({
                          ...prev,
                          [img.id]: {
                            problemId,
                            sourceNumbers:
                              prev[img.id]?.sourceNumbers ||
                              d?.sourceNumbers ||
                              "",
                          },
                        }));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    >
                      <option value="">— Select draft —</option>
                      {draftOptions.map((o) => (
                        <option key={o.problemId} value={o.problemId}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              );
            })}
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={skipOrphans}
              onChange={(e) => setSkipOrphans(e.target.checked)}
            />
            Skip remaining unassigned figures (I&apos;ll fix in Content Studio)
          </label>
        </section>
      )}

      {needing.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-amber-900">
            Questions that mention a figure ({needing.length})
          </h3>
          <ul className="space-y-3">
            {needing.map((d) => (
              <li
                key={d.problemId}
                className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3"
              >
                <p className="text-xs font-semibold text-slate-500">
                  {d.sourceNumbers ? `#${d.sourceNumbers}` : "No packet # yet"}
                  {d.topic ? ` · ${d.topic}` : ""}
                </p>
                <p className="mt-1 text-sm text-slate-800">{d.promptPreview}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Packet question #
                    <input
                      value={draftNumber[d.problemId] || ""}
                      onChange={(e) =>
                        setDraftNumber((prev) => ({
                          ...prev,
                          [d.problemId]: e.target.value,
                        }))
                      }
                      placeholder="from packet"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Attach figure
                    <select
                      value={draftImage[d.problemId] || ""}
                      onChange={(e) =>
                        setDraftImage((prev) => ({
                          ...prev,
                          [d.problemId]: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                    >
                      <option value="">— Choose image —</option>
                      {selectableImages.map((img) => (
                        <option key={img.id} value={img.relUrl}>
                          Page {img.page}
                          {img.kind === "embedded"
                            ? ` fig ${img.index}`
                            : " page render"}
                          {img.autoLinked ? " (already used)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {draftImage[d.problemId] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draftImage[d.problemId]}
                    alt="Selected figure"
                    className="mt-2 max-h-36 rounded-lg border border-slate-200 object-contain"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && (
        <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-[#fb7185]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void apply()}
          className="btn-live btn-touch rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-amber-600 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save figure assignments"}
        </button>
      </div>
    </div>
  );
}
