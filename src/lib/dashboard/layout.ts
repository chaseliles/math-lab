import {
  PANEL_BY_ID,
  panelsForSurface,
  type DashboardSurface,
  type PanelSpan,
} from "@/lib/dashboard/registry";

export type PanelInstance = {
  id: string;
  enabled: boolean;
  order: number;
  span: PanelSpan;
};

export type DashboardLayout = {
  version: 1;
  panels: PanelInstance[];
};

export function defaultLayout(surface: DashboardSurface): DashboardLayout {
  const panels = panelsForSurface(surface).map((p) => ({
    id: p.id,
    enabled: p.defaultEnabled,
    order: p.defaultOrder,
    span: p.defaultSpan,
  }));
  panels.sort((a, b) => a.order - b.order);
  return { version: 1, panels };
}

/**
 * Merge saved layout with registry (adds new panels, drops unknown ids).
 */
export function resolveLayout(
  surface: DashboardSurface,
  saved: DashboardLayout | null | undefined
): DashboardLayout {
  const base = defaultLayout(surface);
  if (!saved?.panels?.length) return base;

  const byId = new Map(saved.panels.map((p) => [p.id, p]));
  const panels: PanelInstance[] = base.panels.map((def) => {
    const prev = byId.get(def.id);
    if (!prev) return def;
    return {
      id: def.id,
      enabled: !!prev.enabled,
      order: typeof prev.order === "number" ? prev.order : def.order,
      span:
        prev.span === "main" || prev.span === "side" || prev.span === "full"
          ? prev.span
          : def.span,
    };
  });
  panels.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return { version: 1, panels };
}

export function parseDashboardLayout(raw: unknown): DashboardLayout | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as { version?: number; panels?: unknown };
  if (!Array.isArray(o.panels)) return null;
  const panels: PanelInstance[] = [];
  for (const item of o.panels) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    const id = String(p.id || "");
    if (!id || !PANEL_BY_ID[id]) continue;
    panels.push({
      id,
      enabled: p.enabled !== false,
      order: typeof p.order === "number" ? p.order : 100,
      span:
        p.span === "main" || p.span === "side" || p.span === "full"
          ? p.span
          : PANEL_BY_ID[id].defaultSpan,
    });
  }
  if (!panels.length) return null;
  return { version: 1, panels };
}

export function enabledPanels(layout: DashboardLayout): PanelInstance[] {
  return layout.panels
    .filter((p) => p.enabled)
    .sort((a, b) => a.order - b.order);
}

/** Move `fromId` to the position of `toId` and reindex orders. */
export function reorderPanels(
  layout: DashboardLayout,
  fromId: string,
  toId: string
): DashboardLayout {
  if (fromId === toId) return layout;
  const sorted = [...layout.panels].sort((a, b) => a.order - b.order);
  const from = sorted.findIndex((p) => p.id === fromId);
  const to = sorted.findIndex((p) => p.id === toId);
  if (from < 0 || to < 0) return layout;
  const next = [...sorted];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return {
    version: 1,
    panels: next.map((p, idx) => ({ ...p, order: (idx + 1) * 10 })),
  };
}

export type LayoutRow =
  | { kind: "full"; panel: PanelInstance }
  | { kind: "grid"; main: PanelInstance[]; side: PanelInstance[] };

/**
 * Walk panels in order: full-width panels break the two-column flow so
 * "Full width" actually spans the page.
 */
export function layoutRows(panels: PanelInstance[]): LayoutRow[] {
  const rows: LayoutRow[] = [];
  let main: PanelInstance[] = [];
  let side: PanelInstance[] = [];

  const flushGrid = () => {
    if (!main.length && !side.length) return;
    rows.push({ kind: "grid", main, side });
    main = [];
    side = [];
  };

  for (const p of panels) {
    if (p.span === "full") {
      flushGrid();
      rows.push({ kind: "full", panel: p });
    } else if (p.span === "side") {
      side.push(p);
    } else {
      main.push(p);
    }
  }
  flushGrid();
  return rows;
}
