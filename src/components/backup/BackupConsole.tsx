"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHero, PageShell } from "@/components/ui/PageHero";

type BackupMeta = {
  id: string;
  createdAt: string;
  createdByUsername: string | null;
  label: string;
  types: string[];
  counts: Record<string, number>;
  sizeBytes: number;
  sizeLabel?: string;
  note: string;
};

type Retention = { maxCount: number; maxAgeDays: number };

const TYPE_LABELS: Record<string, string> = {
  problems: "Problem bank",
  users: "Users",
  courses: "Courses & enrollments",
  shortcuts: "Shortcuts",
  videos: "Videos / links",
  sessions: "Practice sessions",
  feedback: "Issue reports",
  import_jobs: "Import jobs",
  scoring_packs: "Scoring packs",
  system_config: "System config",
};

export function BackupConsole({ isAdmin }: { isAdmin: boolean }) {
  const [backups, setBackups] = useState<BackupMeta[]>([]);
  const [allowedTypes, setAllowedTypes] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [retention, setRetention] = useState<Retention>({
    maxCount: 20,
    maxAgeDays: 30,
  });
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [restoreTypes, setRestoreTypes] = useState<Record<string, string[]>>(
    {}
  );
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");

  const load = useCallback(async () => {
    const res = await fetch("/api/backups");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to load");
    setBackups(data.backups || []);
    setAllowedTypes(data.allowedTypes || []);
    setSelectedTypes(data.allowedTypes || []);
    if (data.retention) setRetention(data.retention);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      setErr(e instanceof Error ? e.message : "Load failed")
    );
  }, [load]);

  function toggleType(t: string) {
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  }

  async function create() {
    setLoading(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          types: selectedTypes,
          label: label || undefined,
          note: note || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Backup failed");
      setMsg(`Backup created: ${data.backup.label} (${data.backup.sizeLabel})`);
      setLabel("");
      setNote("");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Backup failed");
    } finally {
      setLoading(false);
    }
  }

  async function restore(id: string) {
    const types = restoreTypes[id];
    if (
      !confirm(
        restoreMode === "replace"
          ? "REPLACE will overwrite selected data types. Continue?"
          : "Merge restore selected types into the live database?"
      )
    ) {
      return;
    }
    setLoading(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/backups/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          types: types?.length ? types : undefined,
          mode: restoreMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Restore failed");
      setMsg(`Restored: ${JSON.stringify(data.restored)}`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Restore failed");
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this backup permanently?")) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(`/api/backups/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setMsg("Backup deleted.");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setLoading(false);
    }
  }

  async function saveRetention() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/backups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(retention),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setMsg(
        `Retention saved. Pruned ${data.pruned?.length || 0} old backup(s).`
      );
      if (data.retention) setRetention(data.retention);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageShell>
      <PageHero
        accent={isAdmin ? "admin" : "ops"}
        badge={isAdmin ? "Admin · data" : "Ops · data"}
        title="Backups"
        titleAccent="& Restore"
        description={
          <>
            Snapshot dynamic data (problems, users, courses) — not website code.
            Stored under{" "}
            <code className="rounded bg-white/10 px-1 text-xs text-slate-300">
              private/backups/
            </code>
            . Old backups auto-delete by count and age.
          </>
        }
        stats={[
          {
            label: "snapshots",
            value: backups.length,
            tone: "text-indigo-300",
          },
        ]}
      />

      {err && (
        <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-[#fb7185]">
          {err}
        </p>
      )}
      {msg && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-[#6ee7b7]">
          {msg}
        </p>
      )}

      {/* Create */}
      <section className="studio-well">
        <h2 className="font-bold text-[color:var(--lab-ink)]">Create backup</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (optional)"
            className="rounded-xl border px-3 py-2 text-sm"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            className="rounded-xl border px-3 py-2 text-sm"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {allowedTypes.map((t) => (
            <label
              key={t}
              className={`lab-pill lab-pill-sm cursor-pointer ${
                selectedTypes.includes(t) ? "lab-pill-solid" : "lab-pill-ghost"
              }`}
            >
              <input
                type="checkbox"
                className="mr-1.5"
                checked={selectedTypes.includes(t)}
                onChange={() => toggleType(t)}
              />
              {TYPE_LABELS[t] || t}
            </label>
          ))}
        </div>
        <button
          type="button"
          disabled={loading || !selectedTypes.length}
          onClick={() => void create()}
          className="lab-pill lab-pill-solid mt-4 disabled:opacity-50"
        >
          {loading ? "Working…" : "Create backup now"}
        </button>
      </section>

      {/* Retention (admin) */}
      {isAdmin && (
        <section className="studio-well">
          <h2 className="font-bold text-[color:var(--lab-ink)]">Auto-cleanup</h2>
          <p className="mt-1 text-xs text-slate-500">
            Backups older than max age, or beyond max count (newest kept), are
            deleted automatically.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-4">
            <label className="text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                Max backups
              </span>
              <input
                type="number"
                min={1}
                max={200}
                value={retention.maxCount}
                onChange={(e) =>
                  setRetention((r) => ({
                    ...r,
                    maxCount: Number(e.target.value) || 1,
                  }))
                }
                className="w-28 rounded-xl border px-3 py-2"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                Max age (days)
              </span>
              <input
                type="number"
                min={1}
                max={3650}
                value={retention.maxAgeDays}
                onChange={(e) =>
                  setRetention((r) => ({
                    ...r,
                    maxAgeDays: Number(e.target.value) || 1,
                  }))
                }
                className="w-28 rounded-xl border px-3 py-2"
              />
            </label>
            <button
              type="button"
              disabled={loading}
              onClick={() => void saveRetention()}
              className="lab-pill lab-pill-ghost"
            >
              Save & prune now
            </button>
          </div>
        </section>
      )}

      {/* Restore mode */}
      <section className="studio-well text-sm">
        <span className="font-semibold text-slate-800">Restore mode: </span>
        <label className="ml-3 mr-4">
          <input
            type="radio"
            name="mode"
            checked={restoreMode === "merge"}
            onChange={() => setRestoreMode("merge")}
          />{" "}
          Merge (upsert by id — safer)
        </label>
        {isAdmin && (
          <label>
            <input
              type="radio"
              name="mode"
              checked={restoreMode === "replace"}
              onChange={() => setRestoreMode("replace")}
            />{" "}
            Replace (wipe selected types first — admin only)
          </label>
        )}
      </section>

      {/* List */}
      <section className="space-y-3">
        <h2 className="font-bold text-slate-900">
          Available backups ({backups.length})
        </h2>
        {!backups.length && (
          <p className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-[color:var(--lab-dim)]">
            No backups yet. Create one before you import or make big changes.
          </p>
        )}
        {backups.map((b) => (
          <div
            key={b.id}
            className="card-live rounded-2xl border border-white/10 bg-white/[0.04] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">{b.label}</p>
                <p className="text-xs text-slate-500">
                  {new Date(b.createdAt).toLocaleString()}
                  {b.createdByUsername ? ` · ${b.createdByUsername}` : ""}
                  {" · "}
                  {b.sizeLabel || `${b.sizeBytes} B`}
                </p>
                <p className="mt-1 flex flex-wrap gap-1">
                  {b.types.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[color:var(--lab-dim)]"
                    >
                      {TYPE_LABELS[t] || t}
                      {b.counts[t] != null ? ` (${b.counts[t]})` : ""}
                    </span>
                  ))}
                </p>
                {b.note && (
                  <p className="mt-1 text-xs text-slate-500">{b.note}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void restore(b.id)}
                  className="lab-pill lab-pill-sm lab-pill-solid disabled:opacity-50"
                >
                  Restore
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void remove(b.id)}
                  className="lab-pill lab-pill-sm lab-pill-ghost text-[#fb7185] disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <span className="text-[10px] font-semibold uppercase text-slate-400">
                Restore only:
              </span>
              {b.types.map((t) => {
                const sel = restoreTypes[b.id] || b.types;
                const on = sel.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setRestoreTypes((prev) => {
                        const cur = prev[b.id] || [...b.types];
                        const next = on
                          ? cur.filter((x) => x !== t)
                          : [...cur, t];
                        return { ...prev, [b.id]: next };
                      });
                    }}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      on
                        ? "bg-emerald-500/15 text-[#6ee7b7]"
                        : "bg-white/[0.06] text-[color:var(--lab-faint)] line-through"
                    }`}
                  >
                    {TYPE_LABELS[t] || t}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </PageShell>
  );
}
