"use client";

import { useEffect, useRef, useState } from "react";
import { CONTEST_LIST } from "@/lib/contest-packs";
import { LandContestIcon } from "./LandContestIcon";

const SPEED = 38;
const TITLE_FOLD_MS = 280;
const PILL_MS = 380;

const FORM_HINT: Record<string, string> = {
  NUMBER_SENSE: "No calculator · no erase through last attempt",
  CALCULATOR: "Numerical / Stated / Geometry cycles",
  MATHEMATICS: "Multiple choice A–E",
  SCIENCE: "Biology, Chemistry, Physics thirds",
  ACCOUNTING: "Debits, statements, theory",
  COMPUTER_SCIENCE: "Written Java exam — not the programming meet",
  CURRENT_ISSUES: "A–D current events · essay later",
  LITERARY_CRITICISM: "Terms, reading list, unseen passages",
  SOCIAL_STUDIES: "Three parts, 1 / 2 / 3 points",
  SPELLING: "Proofreading, vocabulary, dictation",
};

const GLOW: Record<string, string> = {
  NUMBER_SENSE: "139, 92, 246",
  CALCULATOR: "13, 148, 136",
  MATHEMATICS: "40, 90, 255",
  SCIENCE: "16, 185, 129",
  ACCOUNTING: "100, 116, 139",
  COMPUTER_SCIENCE: "14, 165, 233",
  CURRENT_ISSUES: "245, 158, 11",
  LITERARY_CRITICISM: "244, 63, 94",
  SOCIAL_STUDIES: "6, 182, 212",
  SPELLING: "20, 184, 166",
};

function reduceMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function LandContestCarousel() {
  const n = CONTEST_LIST.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [titlePhase, setTitlePhase] = useState<"in" | "out" | "idle">("idle");
  const [title, setTitle] = useState(CONTEST_LIST[0].name);
  const [iconFrom, setIconFrom] = useState(CONTEST_LIST[0].id);
  const [iconTo, setIconTo] = useState(CONTEST_LIST[0].id);
  const [bodyFrom, setBodyFrom] = useState<(typeof CONTEST_LIST)[number] | null>(
    null
  );
  const [bodyTo, setBodyTo] = useState(CONTEST_LIST[0]);
  const stageRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const xRef = useRef(0);
  const pausedRef = useRef(false);
  const iRef = useRef(0);
  const lastBtn = useRef<HTMLElement | null>(null);
  const pillReady = useRef(false);
  const loop = [...CONTEST_LIST, ...CONTEST_LIST];
  const c = CONTEST_LIST[i];
  const glow = GLOW[c.id] || "40, 90, 255";

  pausedRef.current = paused;
  iRef.current = i;

  useEffect(() => {
    if (title === c.name) return;
    if (reduceMotion()) {
      setTitle(c.name);
      setTitlePhase("idle");
      setIconFrom(c.id);
      setIconTo(c.id);
      return;
    }
    setTitlePhase("out");
    setIconFrom(iconTo);
    setIconTo(c.id);
    setBodyFrom(bodyTo);
    setBodyTo(c);
    const t = window.setTimeout(() => {
      setTitle(c.name);
      setTitlePhase("in");
    }, TITLE_FOLD_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id, c.name]);

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    const pill = pillRef.current;
    if (!stage || !track || !pill) return;

    let raf = 0;
    let last = performance.now();

    const firstBtn = track.querySelector("button");
    if (firstBtn) {
      const sr0 = stage.getBoundingClientRect();
      const cx0 = sr0.left + sr0.width / 2;
      const r0 = firstBtn.getBoundingClientRect();
      xRef.current += r0.left + r0.width / 2 - cx0;
      track.style.transform = `translate3d(${-xRef.current}px,0,0)`;
    }

    let pillTimer = 0;
    const padX = 10;
    const padY = 5;
    const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
    const boxOf = (el: HTMLElement) => ({
      left: el.offsetLeft - padX,
      top: el.offsetTop - padY,
      width: el.offsetWidth + padX * 2,
      height: el.offsetHeight + padY * 2,
    });
    const paint = (
      box: { left: number; top: number; width: number; height: number },
      motion: string
    ) => {
      pill.style.transition = motion;
      pill.style.left = `${box.left}px`;
      pill.style.top = `${box.top}px`;
      pill.style.width = `${box.width}px`;
      pill.style.height = `${box.height}px`;
    };

    const placePill = (btn: HTMLElement) => {
      window.clearTimeout(pillTimer);
      const next = boxOf(btn);
      const prev = lastBtn.current;
      const wrap = prev ? btn.offsetLeft < prev.offsetLeft - 280 : false;
      if (!pillReady.current || reduceMotion() || wrap || !prev) {
        paint(next, "none");
        pillReady.current = true;
        return;
      }
      const from = boxOf(prev);
      const goingRight = next.left >= from.left;
      const tween = `left ${PILL_MS}ms ${ease}, width ${PILL_MS}ms ${ease}, height ${PILL_MS}ms ${ease}, top ${PILL_MS}ms ${ease}`;
      if (goingRight) {
        paint(
          {
            left: from.left,
            top: next.top,
            width: next.left + next.width - from.left,
            height: next.height,
          },
          tween
        );
        pillTimer = window.setTimeout(() => paint(next, tween), PILL_MS);
      } else {
        paint(
          {
            left: next.left,
            top: next.top,
            width: from.left + from.width - next.left,
            height: next.height,
          },
          tween
        );
        pillTimer = window.setTimeout(() => paint(next, tween), PILL_MS);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const half = track.scrollWidth / 2;
      if (!pausedRef.current && !reduceMotion() && half > 1) {
        xRef.current += (SPEED * dt) / 1000;
        if (xRef.current >= half) xRef.current -= half;
        track.style.transform = `translate3d(${-xRef.current}px,0,0)`;
      }

      const sr = stage.getBoundingClientRect();
      const cx = sr.left + sr.width / 2;
      const buttons = track.querySelectorAll("button");
      let best: HTMLElement | null = null;
      let bestD = Infinity;
      buttons.forEach((b) => {
        const r = b.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - cx);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      });

      const bestBtn = best as HTMLElement | null;
      if (bestBtn && bestBtn !== lastBtn.current) {
        const id = bestBtn.dataset.id || "";
        const next = CONTEST_LIST.findIndex((item) => item.id === id);
        if (next >= 0 && next !== iRef.current) setI(next);
        placePill(bestBtn);
        lastBtn.current = bestBtn;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(pillTimer);
    };
  }, [n]);

  function centerOn(id: string) {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;
    const cx =
      stage.getBoundingClientRect().left + stage.getBoundingClientRect().width / 2;
    const buttons = [
      ...track.querySelectorAll<HTMLElement>(`button[data-id="${id}"]`),
    ];
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const b of buttons) {
      const r = b.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - cx);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (!best) return;
    const mid = best.getBoundingClientRect().left + best.getBoundingClientRect().width / 2;
    xRef.current += mid - cx;
    const half = track.scrollWidth / 2;
    if (half > 1) {
      while (xRef.current < 0) xRef.current += half;
      while (xRef.current >= half) xRef.current -= half;
    }
    track.style.transform = `translate3d(${-xRef.current}px,0,0)`;
  }

  return (
    <div className="land-stage-wrap">
    <aside
      ref={stageRef}
      className="land-stage land-carousel"
      aria-roledescription="carousel"
      aria-label="Covered contests"
      style={{
        ["--glow" as string]: glow,
        boxShadow: `0 0 0 1px rgb(${glow}), 0 0 56px -12px rgba(${glow}, 0.55)`,
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
      }}
    >
      <div className="land-card">
        <div className="land-card-title">
          <span className="land-icon-swap" aria-hidden>
            {iconFrom !== iconTo ? (
              <span key={`from-${iconFrom}`} className="land-icon is-from">
                <LandContestIcon id={iconFrom} />
              </span>
            ) : null}
            <span
              key={`to-${iconTo}`}
              className={`land-icon${iconFrom !== iconTo ? " is-to" : ""}`}
            >
              <LandContestIcon id={iconTo} />
            </span>
          </span>
          <div className={`land-title-slot is-${titlePhase}`}>
            <h2>{title}</h2>
          </div>
        </div>
        <div className="land-body">
          {bodyFrom && bodyFrom.id !== bodyTo.id ? (
            <div key={`from-${bodyFrom.id}`} className="land-body-pane is-from">
              <p className="land-card-desc">{bodyFrom.description}</p>
              <p className="land-card-meta">
                {bodyFrom.problemCount} items
                {FORM_HINT[bodyFrom.id] ? ` · ${FORM_HINT[bodyFrom.id]}` : ""}
              </p>
              <div className="land-card-topics">
                {bodyFrom.topics.slice(0, 5).map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </div>
          ) : null}
          <div
            key={`to-${bodyTo.id}`}
            className={`land-body-pane${bodyFrom && bodyFrom.id !== bodyTo.id ? " is-to" : ""}`}
          >
            <p className="land-card-desc">{bodyTo.description}</p>
            <p className="land-card-meta">
              {bodyTo.problemCount} items
              {FORM_HINT[bodyTo.id] ? ` · ${FORM_HINT[bodyTo.id]}` : ""}
            </p>
            <div className="land-card-topics">
              {bodyTo.topics.slice(0, 5).map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="land-ticker" role="tablist" aria-label="Contests">
        <div className="land-ticker-track" ref={trackRef}>
          <span className="land-ticker-pill" ref={pillRef} aria-hidden />
          {loop.map((item, idx) => (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              role="tab"
              data-id={item.id}
              className={item.id === c.id ? "is-on" : ""}
              aria-selected={item.id === c.id}
              onClick={() => centerOn(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </aside>
    </div>
  );
}
