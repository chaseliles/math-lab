"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { NavBadge } from "./NavBadge";
import {
  TOUR_NAV_HIGHLIGHT_EVENT,
  type TourNavHighlightDetail,
} from "@/lib/tour-nav-highlight";

export type NavItem = {
  href: string;
  label: string;
  description?: string;
  /** Red bubble count (e.g. open issues) */
  badge?: number;
};

export type NavGroup =
  | {
      type: "link";
      href: string;
      label: string;
      badge?: number;
      /** High-score / celebrate styling (e.g. new-user demo tour) */
      celebrate?: boolean;
    }
  | {
      type: "dropdown";
      label: string;
      items: NavItem[];
      badge?: number;
      /** Parent is a real page (Folio). Clicking the group goes here. */
      href?: string;
    };

function navPath(href: string) {
  const q = href.indexOf("?");
  return q === -1 ? href : href.slice(0, q);
}

function isActive(pathname: string, href: string) {
  const path = navPath(href);
  if (path === "/app" || path === "/instructor" || path === "/admin") {
    return pathname === path;
  }
  return pathname === path || pathname.startsWith(path + "/");
}

function groupActive(pathname: string, items: NavItem[], href?: string) {
  if (href && isActive(pathname, href)) return true;
  return items.some((i) => isActive(pathname, i.href));
}

function groupBadge(g: Extract<NavGroup, { type: "dropdown" }>) {
  if (typeof g.badge === "number") return g.badge;
  return g.items.reduce((sum, i) => sum + (i.badge || 0), 0);
}

/** True when the device has a real mouse hover (not touch-as-hover). */
function useFineHover() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const apply = () => setFine(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return fine;
}

export function NavMenu({
  groups,
  children,
  variant = "light",
}: {
  groups: NavGroup[];
  children?: React.ReactNode;
  /** dark = Content Studio / app-nav theme (default for AppNav) */
  variant?: "light" | "dark";
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dark = variant === "dark";
  /** Hover-open menus only on mouse; touch uses click alone (avoids double-tap). */
  const fineHover = useFineHover();

  useEffect(() => {
    setMounted(true);
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const openMenu = useCallback(
    (label: string) => {
      clearCloseTimer();
      setOpen(label);
    },
    [clearCloseTimer]
  );

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimer.current = setTimeout(() => setOpen(null), 280);
  }, [clearCloseTimer]);

  useEffect(() => {
    setOpen(null);
  }, [pathname]);

  // Product tour: open dropdown + flash matching nav target
  useEffect(() => {
    function flashEl(el: Element | null, cls: string, ms: number) {
      if (!el) return;
      el.classList.remove(cls);
      // reflow so animation restarts
      void (el as HTMLElement).offsetWidth;
      el.classList.add(cls);
      window.setTimeout(() => el.classList.remove(cls), ms);
    }

    function onTourHighlight(e: Event) {
      const detail = (e as CustomEvent<TourNavHighlightDetail>).detail || {};
      const ms = detail.durationMs ?? 2800;
      clearCloseTimer();

      if (detail.dropdown) {
        openMenu(detail.dropdown);
        // Flash the dropdown trigger after open paints
        window.requestAnimationFrame(() => {
          const trigger = rootRef.current?.querySelector(
            `[data-nav-dropdown="${CSS.escape(detail.dropdown!)}"]`
          );
          flashEl(trigger ?? null, "ml-tour-nav-flash-parent", ms);
        });
      }

      // Allow dropdown panel to mount before flashing the item
      window.setTimeout(
        () => {
          if (detail.navId) {
            const special = document.querySelector(
              `[data-nav-id="${CSS.escape(detail.navId)}"]`
            );
            flashEl(special, "ml-tour-nav-flash", ms);
            special?.scrollIntoView({ block: "nearest", behavior: "smooth" });
            return;
          }
          if (detail.href) {
            const link = rootRef.current?.querySelector(
              `[data-nav-href="${CSS.escape(detail.href)}"]`
            );
            flashEl(link ?? null, "ml-tour-nav-flash", ms);
            link?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
        },
        detail.dropdown ? 80 : 0
      );

      // Keep dropdown open long enough to see the flash, then close
      if (detail.dropdown) {
        window.setTimeout(() => {
          setOpen((cur) => (cur === detail.dropdown ? null : cur));
        }, ms + 200);
      }
    }

    window.addEventListener(TOUR_NAV_HIGHLIGHT_EVENT, onTourHighlight);
    return () =>
      window.removeEventListener(TOUR_NAV_HIGHLIGHT_EVENT, onTourHighlight);
  }, [clearCloseTimer, openMenu]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearCloseTimer();
    };
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.dataset.navMenuOpen = "1";
    return () => {
      delete document.body.dataset.navMenuOpen;
      document.body.style.overflow = prev;
    };
  }, [open]);

  const lightIdle =
    "rounded-lg px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900";
  const lightActive =
    "rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-900";

  const scrim =
    mounted &&
    open &&
    createPortal(
      <div
        className="app-nav-scrim"
        aria-hidden
        onClick={() => setOpen(null)}
      />,
      document.body
    );

  return (
    <>
      {scrim}
      <nav
        ref={rootRef}
        className="relative z-10 flex flex-wrap items-center gap-1.5 overflow-visible text-sm"
        aria-label="Main"
      >
        {groups.map((g) => {
          if (g.type === "link") {
            const active = isActive(pathname, g.href);
            if (!dark) {
              return (
                <Link
                  key={g.href}
                  href={g.href}
                  data-nav-href={g.href}
                  className={`btn-live relative inline-flex items-center overflow-visible ${
                    active ? lightActive : lightIdle
                  } ${g.celebrate ? "ml-new-user-tour-link" : ""}`}
                >
                  {g.label}
                  <NavBadge count={g.badge} placement="corner" />
                </Link>
              );
            }
            return (
              <Link
                key={g.href}
                href={g.href}
                data-nav-href={g.href}
                className={`btn-live app-nav-item relative overflow-visible ${
                  active ? "app-nav-item-active" : ""
                } ${g.celebrate ? "ml-new-user-tour-link" : ""}`}
              >
                <span className="app-nav-label font-semibold">{g.label}</span>
                <NavBadge count={g.badge} placement="corner" />
              </Link>
            );
          }

          const active = groupActive(pathname, g.items, g.href);
          const isOpen = open === g.label;
          const badge = groupBadge(g);

          return (
            <DropdownGroup
              key={g.label}
              label={g.label}
              items={g.items}
              badge={badge}
              active={active}
              isOpen={isOpen}
              dark={dark}
              fineHover={fineHover}
              pathname={pathname}
              lightActive={lightActive}
              lightIdle={lightIdle}
              onOpen={() => openMenu(g.label)}
              onScheduleClose={scheduleClose}
              onToggle={() => {
                clearCloseTimer();
                // Clicking an already-open topic keeps it open.
                // Close only on mouse leave, another topic, Escape, or outside click.
                setOpen(g.label);
              }}
              onClose={() => setOpen(null)}
            />
          );
        })}
        {children ? (
          <div className="ml-0.5 flex flex-wrap items-center gap-1.5 border-l border-white/10 pl-2 sm:ml-1 sm:pl-2.5">
            {children}
          </div>
        ) : null}
      </nav>
    </>
  );
}

/** Dark-nav connected dropdown: topic chip + panel share one continuous outline. */
function DropdownGroup({
  label,
  items,
  badge,
  active,
  isOpen,
  dark,
  fineHover,
  pathname,
  lightActive,
  lightIdle,
  onOpen,
  onScheduleClose,
  onToggle,
  onClose,
}: {
  label: string;
  items: NavItem[];
  badge: number;
  active: boolean;
  isOpen: boolean;
  dark: boolean;
  fineHover: boolean;
  pathname: string;
  lightActive: string;
  lightIdle: string;
  onOpen: () => void;
  onScheduleClose: () => void;
  onToggle: () => void;
  onClose: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ tw: 0, th: 0, pw: 0, ph: 0 });

  useEffect(() => {
    if (!isOpen || !dark) return;
    const measure = () => {
      const t = triggerRef.current;
      const p = panelRef.current;
      if (!t || !p) return;
      setDims({
        tw: t.offsetWidth,
        th: t.offsetHeight,
        pw: Math.max(t.offsetWidth, p.offsetWidth),
        ph: p.offsetHeight,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (triggerRef.current) ro.observe(triggerRef.current);
    if (panelRef.current) ro.observe(panelRef.current);
    // second frame after open animation / content paint
    const id = window.requestAnimationFrame(() => measure());
    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(id);
    };
  }, [isOpen, dark, label, items.length]);

  // Match nav button spacing (gap-1.5 = 6px) above the menu extension.
  // L-step is a concave scoop (reversed from the outward bump).
  const gap = 6;
  const r = 12;
  const { tw, th, pw, ph } = dims;
  const totalH = th + ph;
  const outlinePath =
    tw > 0 && ph > 0
      ? buildConnectedMenuPath({ tw, th, pw, ph, gap, r })
      : "";

  const gradId = `nav-drop-fill-${label.replace(/\s+/g, "-")}`;

  return (
    <div
      ref={rootRef}
      className={`relative overflow-visible ${
        dark && isOpen ? "app-nav-dropdown-root is-open z-50" : ""
      }`}
      onMouseEnter={fineHover ? onOpen : undefined}
      onMouseLeave={fineHover ? onScheduleClose : undefined}
    >
      {/* Single silhouette behind topic + panel (continuous left, smooth join) */}
      {dark && isOpen && outlinePath ? (
        <svg
          className="app-nav-dropdown-silhouette pointer-events-none absolute left-0 top-0 z-[51] overflow-visible"
          width={Math.max(pw, tw) + 4}
          height={totalH + 4}
          viewBox={`0 0 ${Math.max(pw, tw) + 4} ${totalH + 4}`}
          aria-hidden
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0.15" y2="1">
              <stop
                offset="0%"
                stopColor="var(--nav-drop-svg-a, rgb(15 23 42))"
                stopOpacity="0.98"
              />
              <stop
                offset="55%"
                stopColor="var(--nav-drop-svg-a, rgb(15 23 42))"
                stopOpacity="0.98"
              />
              <stop
                offset="100%"
                stopColor="var(--nav-drop-svg-b, rgb(2 6 23))"
                stopOpacity="0.98"
              />
            </linearGradient>
          </defs>
          <path
            d={outlinePath}
            fill={`url(#${gradId})`}
            stroke="var(--nav-drop-svg-stroke, rgb(148 163 184 / 0.45))"
            strokeWidth="1.25"
            strokeLinejoin="round"
            transform="translate(1.5 1.5)"
          />
        </svg>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        data-nav-dropdown={label}
        onClick={onToggle}
        className={
          dark
            ? `btn-live app-nav-item app-nav-dropdown-trigger relative z-[54] overflow-visible ${
                active || isOpen ? "app-nav-item-active" : ""
              } ${isOpen ? "is-open" : ""}`
            : `btn-live relative inline-flex items-center overflow-visible ${
                active || isOpen ? lightActive : lightIdle
              }`
        }
      >
        {dark ? (
          <span className="app-nav-label font-semibold">{label}</span>
        ) : (
          label
        )}
        <span
          className={`text-[10px] opacity-70 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden
        >
          ▾
        </span>
        <NavBadge count={badge} placement="corner" />
      </button>

      {isOpen && (
        <div
          role="menu"
          ref={panelRef}
          className={
            dark
              ? "app-nav-dropdown-panel absolute left-0 z-[52] min-w-[13.5rem]"
              : "absolute left-0 z-50 min-w-[13.5rem] pt-1.5"
          }
          style={
            dark && tw
              ? ({
                  ["--nav-trigger-w"]: `${tw}px`,
                  ["--nav-drop-gap"]: `${gap}px`,
                } as CSSProperties)
              : undefined
          }
          onMouseEnter={fineHover ? onOpen : undefined}
        >
          <div
            className={
              dark
                ? "app-nav-dropdown relative z-10 flex flex-col gap-1.5 overflow-visible p-1.5 ml-step-in"
                : "overflow-visible rounded-xl border border-slate-200 bg-white py-1 shadow-lg shadow-slate-900/10 ml-step-in"
            }
          >
            {items.map((item) => {
              const itemActive = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  role="menuitem"
                  data-nav-href={item.href}
                  onClick={onClose}
                  className={`btn-live relative block overflow-visible rounded-lg px-3 py-2.5 transition ${
                    dark
                      ? itemActive
                        ? "app-nav-dropdown-item app-nav-dropdown-item-active"
                        : "app-nav-dropdown-item hover:bg-white/10"
                      : `mx-1.5 ${
                          itemActive
                            ? "bg-indigo-50 text-indigo-900"
                            : "text-slate-700 hover:bg-slate-50"
                        }`
                  }`}
                >
                  <span
                    className={`block pr-4 text-sm font-semibold tracking-tight ${
                      dark ? "app-nav-label" : ""
                    }`}
                  >
                    {item.label}
                  </span>
                  {item.description && (
                    <span
                      className={`mt-0.5 block pr-3 text-[11px] leading-snug ${
                        dark ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      {item.description}
                    </span>
                  )}
                  <NavBadge
                    count={item.badge}
                    placement="corner"
                    className="!-right-0.5 !-top-0.5"
                  />
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Simple L-shaped silhouette (origin = top-left of topic chip).
 *
 *   ╭── topic ──╮
 *   │           │
 *   │           ╰──────────────╮  ← concave scoop (not an outward bump)
 *   │                          │
 *   ╰──────────────────────────╯
 *
 * Left wall is continuous. L-step is a reversed (concave) quarter-circle
 * so the edge scoops from the topic down into the panel top.
 */
function buildConnectedMenuPath({
  tw,
  th,
  pw,
  ph,
  gap,
  r,
}: {
  tw: number;
  th: number;
  pw: number;
  ph: number;
  gap: number;
  r: number;
  jr?: number;
}) {
  const W = Math.max(pw, tw + r * 2 + 8);
  const H = th + ph;
  // Horizontal shelf starts after gap (same as space between nav buttons)
  const topY = th + gap;
  const pr = 8; // topic chip corners
  // Concave L-scoop radius (fit in the gap strip when gap is small)
  const lr = Math.min(pr, Math.max(gap, 4));
  const rr = Math.min(Math.max(r, pr), 12); // outer panel corners

  return [
    // top of topic chip
    `M ${pr} 0`,
    `L ${Math.max(pr, tw - pr)} 0`,
    `A ${pr} ${pr} 0 0 1 ${tw} ${pr}`,
    // DOWN the right edge of topic to the scoop
    `L ${tw} ${topY - lr}`,
    // Concave L (sweep 0): scoops into the notch, not an outward bump
    `A ${lr} ${lr} 0 0 0 ${tw + lr} ${topY}`,
    `L ${W - rr} ${topY}`,
    `A ${rr} ${rr} 0 0 1 ${W} ${topY + rr}`,
    `L ${W} ${H - rr}`,
    `A ${rr} ${rr} 0 0 1 ${W - rr} ${H}`,
    `L ${rr} ${H}`,
    `A ${rr} ${rr} 0 0 1 0 ${H - rr}`,
    // continuous left wall
    `L 0 ${pr}`,
    `A ${pr} ${pr} 0 0 1 ${pr} 0`,
    `Z`,
  ].join(" ");
}
