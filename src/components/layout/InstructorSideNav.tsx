"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { signOutAction } from "@/lib/auth-actions";
import { NavBadge } from "./NavBadge";
import type { NavGroup, NavItem } from "./NavMenu";
import "./instructor-side.css";
import "./instructor-pages.css";

/**
 * Nav motion is Folio's spine (folio/app.js offsetInNav → syncNav).
 * Lab colors stay; ice/slate skin does not come over.
 */

const FOLLOW_MS = 560;

function navPath(href: string) {
  const q = href.indexOf("?");
  return q === -1 ? href : href.slice(0, q);
}

function isActive(pathname: string, href: string) {
  const path = navPath(href);
  if (path === "/instructor" || path === "/admin" || path === "/app") {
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

function routeGroupLabel(pathname: string, groups: NavGroup[]) {
  const g = groups.find(
    (item) =>
      item.type === "dropdown" &&
      groupActive(pathname, item.items, item.href)
  );
  return g ? g.label : null;
}

function activeLinkKey(pathname: string, groups: NavGroup[]) {
  const link = groups.find(
    (g): g is Extract<NavGroup, { type: "link" }> =>
      g.type === "link" && isActive(pathname, g.href)
  );
  return link?.href ?? "/instructor";
}

function reduceMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type ThumbPos = { x: number; y: number; w: number; h: number };

function byKey(root: ParentNode, key: string) {
  return root.querySelector<HTMLElement>(
    '[data-nav-key="' + key.replace(/"/g, "") + '"]'
  );
}

function offsetInNav(el: HTMLElement, nav: HTMLElement): ThumbPos {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== nav) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function innerFull(sub: HTMLElement, inner: HTMLElement) {
  const cs = getComputedStyle(inner);
  const pad =
    (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const fromKids = Array.from(inner.children).reduce(
    (n, el) => n + (el as HTMLElement).offsetHeight,
    0
  );
  let full = Math.max(inner.scrollHeight, fromKids + pad);
  if (full >= 8) return full;
  const prevH = sub.style.height;
  const prevT = sub.style.transition;
  const prevOv = sub.style.overflow;
  sub.style.transition = "none";
  sub.style.overflow = "visible";
  sub.style.height = "auto";
  const again = Array.from(inner.children).reduce(
    (n, el) => n + (el as HTMLElement).offsetHeight,
    0
  );
  full = Math.max(inner.scrollHeight, again + pad);
  sub.style.height = prevH;
  sub.style.overflow = prevOv;
  void sub.offsetHeight;
  sub.style.transition = prevT;
  return full;
}

function placeNavThumbAt(
  thumb: HTMLElement | null,
  pos: ThumbPos | null,
  instant?: boolean
) {
  if (!thumb || !pos) return;
  const nav = thumb.parentElement;
  if (!nav) return;
  const ready = thumb.classList.contains("is-ready");
  thumb.classList.toggle("is-snap", !!(instant || reduceMotion() || !ready));
  const stacked = getComputedStyle(nav).flexDirection !== "row";
  const x = stacked ? 0 : pos.x + nav.scrollLeft;
  const y = pos.y + nav.scrollTop;
  thumb.style.width = stacked ? "100%" : Math.max(8, Math.round(pos.w)) + "px";
  thumb.style.height = Math.max(8, Math.round(pos.h)) + "px";
  thumb.style.transform = "translate3d(" + x + "px," + y + "px,0)";
  if (!ready) requestAnimationFrame(() => thumb.classList.add("is-ready"));
}

function placeNavThumb(
  thumb: HTMLElement | null,
  target: HTMLElement | null,
  instant?: boolean
) {
  if (!thumb || !target) return;
  const nav = thumb.parentElement;
  if (!nav) return;
  placeNavThumbAt(thumb, offsetInNav(target, nav), instant);
}

export function InstructorSideNav({
  groups,
  role,
}: {
  groups: NavGroup[];
  role: string;
}) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const subThumbRef = useRef<HTMLSpanElement>(null);
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  const initialOpen = routeGroupLabel(pathname, groups);
  const [open, setOpen] = useState<string | null>(initialOpen);
  const [thumbOn, setThumbOn] = useState(
    initialOpen ?? activeLinkKey(pathname, groups)
  );
  const [menuOpen, setMenuOpen] = useState(false);

  const openRef = useRef(open);
  const thumbOnRef = useRef(thumbOn);
  const animatingRef = useRef(false);
  const followRef = useRef(0);
  const bootedRef = useRef(false);
  openRef.current = open;
  thumbOnRef.current = thumbOn;

  const navMainButton = useCallback((nav: HTMLElement | null) => {
    if (!nav) return null;
    return (
      nav.querySelector<HTMLElement>("[data-nav-main]") ||
      byKey(nav, thumbOnRef.current)
    );
  }, []);

  const navSubButton = useCallback((nav: HTMLElement | null) => {
    const key = openRef.current;
    if (!nav || !key) return null;
    const group = nav.querySelector<HTMLElement>(
      '.lab-nav-group[data-group="' + key.replace(/"/g, "") + '"]'
    );
    if (!group || !group.classList.contains("is-open")) return null;
    return group.querySelector<HTMLElement>("[data-sub] a.is-on");
  }, []);

  const setNavOpen = useCallback((key: string | null, root?: HTMLElement | null) => {
    const nav = root ?? navRef.current;
    if (!nav) return;
    nav.querySelectorAll<HTMLElement>(".lab-nav-group").forEach((g) => {
      const want = !!key && g.getAttribute("data-group") === key;
      const was = g.classList.contains("is-open");
      const sub = g.querySelector<HTMLElement>(".lab-nav-sub");
      const inner = g.querySelector<HTMLElement>(".lab-nav-sub-inner");
      g.classList.toggle("is-open", want);
      if (!sub || !inner) return;
      const full = innerFull(sub, inner);
      if (reduceMotion()) {
        const prevT = sub.style.transition;
        sub.style.transition = "none";
        sub.style.height = want ? full + "px" : "0px";
        void sub.offsetHeight;
        sub.style.transition = prevT;
        return;
      }
      if (want && !was) {
        sub.style.height = "0px";
        void sub.offsetHeight;
        sub.style.height = full + "px";
      } else if (!want && was) {
        sub.style.height = (sub.offsetHeight || full) + "px";
        void sub.offsetHeight;
        sub.style.height = "0px";
      } else if (want) {
        sub.style.height = full + "px";
      } else {
        sub.style.height = "0px";
      }
    });
  }, []);

  const freezeMeasureNav = useCallback(
    (nextKey: string | null, nextThumb: string) => {
      const nav = navRef.current;
      if (!nav || !nav.parentNode) return { mainPos: null as ThumbPos | null, subPos: null as ThumbPos | null };
      const clone = nav.cloneNode(true) as HTMLElement;
      clone.querySelectorAll(".lab-nav-thumb").forEach((el) => el.remove());
      clone.setAttribute("aria-hidden", "true");
      clone.style.position = "absolute";
      clone.style.left = "-9999px";
      clone.style.top = "0";
      clone.style.width = nav.offsetWidth + "px";
      clone.style.visibility = "hidden";
      clone.style.pointerEvents = "none";
      clone.style.transition = "none";
      clone.querySelectorAll("*").forEach((el) => {
        (el as HTMLElement).style.transition = "none";
      });
      clone.querySelectorAll<HTMLElement>(".lab-nav-group").forEach((g) => {
        const want = g.getAttribute("data-group") === nextKey;
        g.classList.toggle("is-open", want);
        const sub = g.querySelector<HTMLElement>(".lab-nav-sub");
        const inner = g.querySelector<HTMLElement>(".lab-nav-sub-inner");
        if (sub && inner) {
          sub.style.height = want ? innerFull(sub, inner) + "px" : "0px";
        }
      });
      nav.parentNode.appendChild(clone);
      void clone.offsetHeight;
      const mainBtn = byKey(clone, nextThumb);
      const subBtn = nextKey
        ? clone
            .querySelector(
              '.lab-nav-group[data-group="' + nextKey.replace(/"/g, "") + '"]'
            )
            ?.querySelector<HTMLElement>("[data-sub] a.is-on")
        : null;
      const mainPos = mainBtn ? offsetInNav(mainBtn, clone) : null;
      const subPos =
        subBtn && subBtn.offsetHeight >= 12 ? offsetInNav(subBtn, clone) : null;
      clone.remove();
      return { mainPos, subPos };
    },
    []
  );

  const syncNavThumb = useCallback(
    (instant?: boolean, root?: HTMLElement | null) => {
      const nav = root ?? navRef.current;
      if (!nav) return;
      const mainThumb = nav.querySelector<HTMLElement>(
        ".lab-nav-thumb:not(.lab-nav-thumb-sub)"
      );
      const subThumb = nav.querySelector<HTMLElement>(".lab-nav-thumb-sub");
      const mainBtn = navMainButton(nav);
      const subBtn = navSubButton(nav);
      if (mainThumb && mainBtn) placeNavThumb(mainThumb, mainBtn, instant);
      const subOpen = !!(subBtn && subBtn.offsetHeight >= 12);
      if (!subThumb) return;
      if (subOpen && subBtn) {
        const firstShow = !subThumb.classList.contains("is-show");
        placeNavThumb(subThumb, subBtn, instant || firstShow);
        subThumb.classList.add("is-show");
      } else {
        subThumb.classList.remove("is-show");
      }
    },
    [navMainButton, navSubButton]
  );

  const scheduleNavThumbFollow = useCallback(() => {
    window.clearTimeout(followRef.current);
    followRef.current = window.setTimeout(() => {
      animatingRef.current = false;
      syncNavThumb();
    }, FOLLOW_MS);
  }, [syncNavThumb]);

  const finishNavSync = useCallback(
    (instant?: boolean, root?: HTMLElement | null) => {
      const nav = root ?? navRef.current;
      setNavOpen(openRef.current, nav);
      syncNavThumb(instant, nav);
      scheduleNavThumbFollow();
    },
    [setNavOpen, syncNavThumb, scheduleNavThumbFollow]
  );

  const goTo = useCallback(
    (nextOpen: string | null, nextThumb?: string) => {
      const list = groupsRef.current;
      const thumb = nextThumb ?? nextOpen ?? activeLinkKey(pathname, list);
      const instant = reduceMotion();
      const visualGroup = openRef.current;

      if (instant || visualGroup === nextOpen) {
        flushSync(() => {
          setThumbOn(thumb);
          thumbOnRef.current = thumb;
          setOpen(nextOpen);
          openRef.current = nextOpen;
        });
        finishNavSync(instant);
        animatingRef.current = false;
        return;
      }

      const peek = freezeMeasureNav(nextOpen, thumb);
      subThumbRef.current?.classList.remove("is-show");
      animatingRef.current = true;
      setNavOpen(nextOpen);
      flushSync(() => {
        setThumbOn(thumb);
        thumbOnRef.current = thumb;
        setOpen(nextOpen);
        openRef.current = nextOpen;
      });
      if (peek.mainPos) placeNavThumbAt(thumbRef.current, peek.mainPos, false);
      else syncNavThumb();
      scheduleNavThumbFollow();
    },
    [pathname, freezeMeasureNav, setNavOpen, finishNavSync, syncNavThumb, scheduleNavThumbFollow]
  );

  const finishRef = useRef(finishNavSync);
  finishRef.current = finishNavSync;
  const goToRef = useRef(goTo);
  goToRef.current = goTo;

  const bindNav = useCallback((node: HTMLElement | null) => {
    navRef.current = node;
    if (!node) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        finishRef.current(true, node);
        bootedRef.current = true;
      });
    });
  }, []);

  useLayoutEffect(() => {
    if (!bootedRef.current) return;
    goToRef.current(routeGroupLabel(pathname, groupsRef.current));
  }, [pathname]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => {
      if (animatingRef.current) return;
      syncNavThumb(true);
    });
    ro.observe(nav);
    return () => {
      ro.disconnect();
      window.clearTimeout(followRef.current);
    };
  }, [syncNavThumb]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
      <button
        type="button"
        className="lab-nav-burger"
        aria-label="Open menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(true)}
      >
        Menu
      </button>
      {menuOpen ? (
        <button
          type="button"
          className="lab-nav-scrim"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}
      <aside className={`lab-spine${menuOpen ? " is-open" : ""}`}>
        <div className="lab-spine-mark">
          <Link href="/instructor" className="lab-spine-brand">
            <span className="lab-spine-sigma">Σ</span>
            Math Lab
          </Link>
          <p className="lab-spine-role">
            {role === "ADMIN" ? "Admin" : "Instructor"}
          </p>
        </div>

        <nav
          className={`lab-spine-nav${open ? " has-open" : ""}`}
          ref={bindNav}
          aria-label="Instructor"
        >
          <span className="lab-nav-thumb" ref={thumbRef} aria-hidden />
          <span
            className="lab-nav-thumb lab-nav-thumb-sub"
            ref={subThumbRef}
            aria-hidden
          />
          {groups.map((g, i) => {
            if (g.type === "link") {
              const on = isActive(pathname, g.href);
              return (
                <Link
                  key={g.href}
                  href={g.href}
                  data-nav-key={g.href}
                  data-nav-main={thumbOn === g.href ? "on" : undefined}
                  className={`lab-nav-link${on ? " is-on" : ""}${g.celebrate ? " is-tour" : ""}`}
                  style={{ ["--i" as string]: i }}
                  onClick={() => {
                    if (isActive(pathname, g.href)) goTo(null, g.href);
                  }}
                >
                  <span className="lab-nav-ink">{g.label}</span>
                  <NavBadge count={g.badge} placement="inline" />
                </Link>
              );
            }
            const on = groupActive(pathname, g.items, g.href);
            const opened = open === g.label;
            const badge = groupBadge(g);
            const subId = `lab-nav-sub-${g.label.toLowerCase().replace(/\s+/g, "-")}`;
            return (
              <div
                key={g.label}
                className={`lab-nav-group${opened ? " is-open" : ""}`}
                data-group={g.label}
              >
                {g.href ? (
                  <Link
                    href={g.href}
                    className="lab-nav-parent"
                    data-nav-key={g.label}
                    data-nav-main={
                      thumbOn === g.label ? (opened ? "open" : "on") : undefined
                    }
                    style={{ ["--i" as string]: i }}
                    aria-expanded={opened}
                    aria-controls={subId}
                    onClick={(e) => {
                      if (opened && isActive(pathname, g.href!)) {
                        e.preventDefault();
                        goTo(null, on ? g.label : activeLinkKey(pathname, groups));
                        return;
                      }
                      goTo(g.label);
                    }}
                  >
                    <span className="lab-nav-ink">{g.label}</span>
                    <span className="lab-nav-end">
                      <NavBadge count={badge} placement="inline" />
                      <i
                        className="lab-nav-caret"
                        aria-hidden
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (opened) {
                            goTo(null, on ? g.label : activeLinkKey(pathname, groups));
                            return;
                          }
                          goTo(g.label);
                        }}
                      />
                    </span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="lab-nav-parent"
                    data-nav-key={g.label}
                    data-nav-main={
                      thumbOn === g.label ? (opened ? "open" : "on") : undefined
                    }
                    style={{ ["--i" as string]: i }}
                    aria-expanded={opened}
                    aria-controls={subId}
                    onClick={() => {
                      if (opened) {
                        goTo(null, on ? g.label : activeLinkKey(pathname, groups));
                        return;
                      }
                      goTo(g.label);
                    }}
                  >
                    <span className="lab-nav-ink">{g.label}</span>
                    <span className="lab-nav-end">
                      <NavBadge count={badge} placement="inline" />
                      <i className="lab-nav-caret" aria-hidden />
                    </span>
                  </button>
                )}
                <div className="lab-nav-sub" id={subId} data-sub>
                  <div className="lab-nav-sub-inner">
                    {g.items.map((item, j) => {
                      const childOn = isActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={childOn ? "is-on" : ""}
                          style={{ ["--j" as string]: j }}
                        >
                          {item.label}
                          <NavBadge count={item.badge} placement="inline" />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="lab-spine-foot">
          <Link href="/app" className="lab-nav-link lab-nav-quiet">
            <span className="lab-nav-ink">Student view</span>
          </Link>
          {role === "ADMIN" ? (
            <Link href="/admin" className="lab-nav-link lab-nav-quiet">
              <span className="lab-nav-ink">Admin</span>
            </Link>
          ) : null}
          <form action={signOutAction}>
            <button type="submit" className="lab-nav-link lab-nav-quiet">
              <span className="lab-nav-ink">Sign out</span>
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
