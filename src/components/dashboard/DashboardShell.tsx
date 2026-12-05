"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { DashCard } from "@/components/ui/Card";
import {
  enabledPanels,
  layoutRows,
  reorderPanels,
  type DashboardLayout,
  type PanelInstance,
} from "@/lib/dashboard/layout";
import {
  PANEL_BY_ID,
  panelsForSurface,
  type DashboardSurface,
  type PanelSpan,
} from "@/lib/dashboard/registry";

export function DashboardShell({
  surface,
  initialLayout,
  renderPanel,
  toolbar,
  emptyMessage = "No panels enabled. Open Configure to turn features on.",
}: {
  surface: DashboardSurface;
  initialLayout: DashboardLayout;
  renderPanel: (panelId: string) => ReactNode;
  toolbar?: ReactNode;
  emptyMessage?: string;
}) {
  const [layout, setLayout] = useState<DashboardLayout>(initialLayout);
  const [configOpen, setConfigOpen] = useState(false);
  const [draft, setDraft] = useState<DashboardLayout>(initialLayout);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  /** Config modal drag */
  const [cfgDragId, setCfgDragId] = useState<string | null>(null);
  const [cfgOverId, setCfgOverId] = useState<string | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLayout(initialLayout);
  }, [initialLayout]);

  useEffect(() => {
    const nav = document.querySelector(".app-nav-bar");
    if (!(nav instanceof HTMLElement)) return;
    const apply = () => {
      document.documentElement.style.setProperty(
        "--app-nav-h",
        `${Math.round(nav.getBoundingClientRect().height)}px`
      );
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(nav);
    return () => ro.disconnect();
  }, []);

  const catalog = useMemo(() => panelsForSurface(surface), [surface]);
  const active = useMemo(() => enabledPanels(layout), [layout]);
  const rows = useMemo(() => layoutRows(active), [active]);

  const openConfig = () => {
    setDraft(layout);
    setSaveError(null);
    setConfigOpen(true);
  };

  const toggle = (id: string) => {
    setDraft((d) => ({
      ...d,
      panels: d.panels.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    }));
  };

  const setSpan = (id: string, span: PanelSpan) => {
    setDraft((d) => ({
      ...d,
      panels: d.panels.map((p) => (p.id === id ? { ...p, span } : p)),
    }));
  };

  const reorderDraft = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setDraft((d) => reorderPanels(d, fromId, toId));
  };

  const move = (id: string, dir: -1 | 1) => {
    setDraft((d) => {
      const sorted = [...d.panels].sort((a, b) => a.order - b.order);
      const i = sorted.findIndex((p) => p.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= sorted.length) return d;
      return reorderPanels(d, id, sorted[j]!.id);
    });
  };

  const resetDefaults = () => {
    const panels = catalog.map((p) => ({
      id: p.id,
      enabled: p.defaultEnabled,
      order: p.defaultOrder,
      span: p.defaultSpan,
    }));
    panels.sort((a, b) => a.order - b.order);
    setDraft({ version: 1, panels });
  };

  const persistLayout = useCallback(
    async (next: DashboardLayout): Promise<DashboardLayout | null> => {
      setSaving(true);
      setSaveError(null);
      try {
        const res = await fetch("/api/users/me/dashboard", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ surface, layout: next }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data.error === "string" ? data.error : "Save failed"
          );
        }
        const saved = data.layout as DashboardLayout;
        setLayout(saved);
        return saved;
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : "Save failed");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [surface]
  );

  const save = useCallback(async () => {
    const saved = await persistLayout(draft);
    if (saved) setConfigOpen(false);
  }, [draft, persistLayout]);

  /** Live drag-reorder on the board — debounced persist */
  const applyLiveReorder = useCallback(
    (fromId: string, toId: string) => {
      if (fromId === toId) return;
      setLayout((prev) => {
        const next = reorderPanels(prev, fromId, toId);
        if (persistTimer.current) clearTimeout(persistTimer.current);
        persistTimer.current = setTimeout(() => {
          void persistLayout(next);
        }, 400);
        return next;
      });
    },
    [persistLayout]
  );

  useEffect(() => {
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, []);

  const draftSorted = useMemo(
    () => [...draft.panels].sort((a, b) => a.order - b.order),
    [draft.panels]
  );

  function onTileDragStart(e: DragEvent, id: string) {
    setDragId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    // Required in some browsers for drop to fire
    try {
      e.dataTransfer.setData("application/x-panel-id", id);
    } catch {
      /* ignore */
    }
  }

  function onTileDragOver(e: DragEvent, id: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverId !== id) setDragOverId(id);
  }

  function onTileDrop(e: DragEvent, toId: string) {
    e.preventDefault();
    const fromId =
      e.dataTransfer.getData("application/x-panel-id") ||
      e.dataTransfer.getData("text/plain") ||
      dragId;
    if (fromId) applyLiveReorder(fromId, toId);
    setDragId(null);
    setDragOverId(null);
  }

  function onTileDragEnd() {
    setDragId(null);
    setDragOverId(null);
  }

  return (
    <div className="space-y-3">
      <div className="dash-toolbar">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {toolbar}
            {saving ? (
              <span className="text-xs font-medium text-indigo-600">Saving…</span>
            ) : null}
            {saveError && !configOpen ? (
              <span className="text-xs font-medium text-rose-600">{saveError}</span>
            ) : null}
          </div>
          <button type="button" onClick={openConfig} className="ui-btn">
            Configure dashboard
          </button>
        </div>
      </div>

      {!active.length ? (
        <DashCard className="dash-card--empty">{emptyMessage}</DashCard>
      ) : (
        <div className="space-y-4">
          {rows.map((row, ri) => {
            if (row.kind === "full") {
              const p = row.panel;
              return (
                <PanelFrame
                  key={p.id}
                  instance={p}
                  dragging={dragId === p.id}
                  dragOver={dragOverId === p.id && dragId !== p.id}
                  onDragStart={(e) => onTileDragStart(e, p.id)}
                  onDragOver={(e) => onTileDragOver(e, p.id)}
                  onDrop={(e) => onTileDrop(e, p.id)}
                  onDragEnd={onTileDragEnd}
                >
                  {renderPanel(p.id)}
                </PanelFrame>
              );
            }
            return (
              <div
                key={`grid-${ri}`}
                className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]"
              >
                <div className="min-w-0 space-y-4">
                  {row.main.map((p) => (
                    <PanelFrame
                      key={p.id}
                      instance={p}
                      dragging={dragId === p.id}
                      dragOver={dragOverId === p.id && dragId !== p.id}
                      onDragStart={(e) => onTileDragStart(e, p.id)}
                      onDragOver={(e) => onTileDragOver(e, p.id)}
                      onDrop={(e) => onTileDrop(e, p.id)}
                      onDragEnd={onTileDragEnd}
                    >
                      {renderPanel(p.id)}
                    </PanelFrame>
                  ))}
                </div>
                {row.side.length > 0 ? (
                  <aside className="space-y-4 lg:sticky lg:top-[calc(var(--app-nav-h,3.5rem)+3.25rem)] lg:self-start">
                    {row.side.map((p) => (
                      <PanelFrame
                        key={p.id}
                        instance={p}
                        dragging={dragId === p.id}
                        dragOver={dragOverId === p.id && dragId !== p.id}
                        onDragStart={(e) => onTileDragStart(e, p.id)}
                        onDragOver={(e) => onTileDragOver(e, p.id)}
                        onDrop={(e) => onTileDrop(e, p.id)}
                        onDragEnd={onTileDragEnd}
                      >
                        {renderPanel(p.id)}
                      </PanelFrame>
                    ))}
                  </aside>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {configOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close configure"
            onClick={() => setConfigOpen(false)}
          />
          <div
            role="dialog"
            aria-labelledby="dash-config-title"
            className="relative z-10 flex max-h-[min(90vh,40rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-slate-100 px-4 py-3">
              <h2
                id="dash-config-title"
                className="text-base font-bold text-slate-900"
              >
                Configure dashboard
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Drag rows to reorder, toggle panels, and choose main / side /
                full width. Changes save to your account.
              </p>
            </div>
            <ul className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-3 py-3">
              {draftSorted.map((p, idx) => {
                const def = PANEL_BY_ID[p.id];
                if (!def) return null;
                const isOver = cfgOverId === p.id && cfgDragId !== p.id;
                return (
                  <li
                    key={p.id}
                    draggable
                    onDragStart={(e) => {
                      setCfgDragId(p.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", p.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (cfgOverId !== p.id) setCfgOverId(p.id);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from =
                        e.dataTransfer.getData("text/plain") || cfgDragId;
                      if (from) reorderDraft(from, p.id);
                      setCfgDragId(null);
                      setCfgOverId(null);
                    }}
                    onDragEnd={() => {
                      setCfgDragId(null);
                      setCfgOverId(null);
                    }}
                    className={`cursor-grab rounded-xl border px-3 py-2.5 active:cursor-grabbing ${
                      p.enabled
                        ? "border-indigo-200 bg-indigo-50/40"
                        : "border-slate-100 bg-slate-50/80"
                    } ${cfgDragId === p.id ? "opacity-50" : ""} ${
                      isOver ? "ring-2 ring-indigo-400 ring-offset-1" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1 select-none text-slate-400"
                        title="Drag to reorder"
                        aria-hidden
                      >
                        ⋮⋮
                      </span>
                      <label className="mt-0.5 flex shrink-0 cursor-pointer items-center">
                        <input
                          type="checkbox"
                          checked={p.enabled}
                          onChange={() => toggle(p.id)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </label>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900">
                          {def.title}
                        </p>
                        <p className="text-[11px] leading-snug text-slate-500">
                          {def.description}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              ["main", "Main"],
                              ["side", "Side"],
                              ["full", "Full width"],
                            ] as const
                          ).map(([span, label]) => (
                            <button
                              key={span}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSpan(p.id, span);
                              }}
                              className={`ui-btn ${
                                p.span === span ? "ui-btn-on" : ""
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            move(p.id, -1);
                          }}
                          className="btn-live rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 disabled:opacity-30"
                          title="Move up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftSorted.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            move(p.id, 1);
                          }}
                          className="btn-live rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 disabled:opacity-30"
                          title="Move down"
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {saveError && (
              <p className="px-4 text-xs font-medium text-rose-600">
                {saveError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
              <button
                type="button"
                onClick={resetDefaults}
                className="btn-live text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Reset defaults
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfigOpen(false)}
                  className="ui-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void save()}
                  className="ui-btn ui-btn-primary"
                >
                  {saving ? "Saving…" : "Save layout"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PanelFrame({
  instance,
  children,
  dragging,
  dragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  instance: PanelInstance;
  children: ReactNode;
  dragging?: boolean;
  dragOver?: boolean;
  onDragStart: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onDragEnd: () => void;
}) {
  return (
    <div
      className={`relative ${
        dragging ? "opacity-50" : ""
      } ${dragOver ? "rounded-2xl shadow-[0_0_0_2px_#18181b]" : ""}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* Icon-only grip — keeps card chrome clean (no "DRAG" pill) */}
      <div
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className="absolute right-2 top-2 z-20 flex h-7 w-7 cursor-grab items-center justify-center rounded-md text-slate-400/80 transition hover:bg-white/90 hover:text-slate-600 hover:shadow-sm active:cursor-grabbing"
        title="Drag to reorder"
        aria-label={`Drag to reorder ${instance.id}`}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden
        >
          <circle cx="5" cy="3.5" r="1.35" />
          <circle cx="11" cy="3.5" r="1.35" />
          <circle cx="5" cy="8" r="1.35" />
          <circle cx="11" cy="8" r="1.35" />
          <circle cx="5" cy="12.5" r="1.35" />
          <circle cx="11" cy="12.5" r="1.35" />
        </svg>
      </div>
      {children}
    </div>
  );
}
