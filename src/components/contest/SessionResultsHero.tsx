"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ScoreReport } from "@/components/contest/PracticePlayer";

type ThemeUi = {
  badge: string;
  orb: string;
  jumpActive?: string;
  jumpFilled?: string;
  soft?: string;
};

const COLORS = [
  "#818cf8",
  "#2dd4bf",
  "#fbbf24",
  "#f472b6",
  "#a78bfa",
  "#34d399",
  "#fb923c",
  "#38bdf8",
  "#facc15",
  "#e879f9",
  "#ffffff",
];

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "rect" | "circle" | "spark";
  rot: number;
  vr: number;
};

export function SessionResultsHero({
  modeLabel,
  contestName,
  timedOut,
  report,
  previousBest,
  contestTheme,
}: {
  modeLabel: string;
  contestName: string;
  timedOut?: boolean;
  report: ScoreReport;
  previousBest?: number | null;
  contestTheme?: ThemeUi | null;
}) {
  const scorePct = report.maxPossible
    ? Math.round((100 * report.totalScore) / report.maxPossible)
    : 0;

  // Strict personal best: beat a known prior score, OR first non-zero scored run
  const isPersonalBest =
    previousBest != null
      ? report.totalScore > previousBest
      : (report.attemptedCount ?? 0) > 0 && report.totalScore > 0;

  const celebrate = isPersonalBest;

  const badge = contestTheme?.badge || "text-teal-300";
  const orb = contestTheme?.orb || "bg-indigo-400/20";

  const stats = useMemo(
    () => [
      {
        key: "score",
        label: "Score",
        value: String(report.totalScore),
        sub: `/ ${report.maxPossible}`,
        high: celebrate,
      },
      {
        key: "correct",
        label: "Correct",
        value: String(report.correctCount),
        high: celebrate && report.correctCount > 0,
      },
      {
        key: "wrong",
        label: "Wrong",
        value: String(report.wrongCount),
        high: false,
      },
      {
        key: "skip",
        label: "Skip penalty",
        value: String(report.skipCount),
        high: false,
      },
      {
        key: "attempted",
        label: "Attempted",
        value: String(report.attemptedCount ?? 0),
        high: false,
      },
      {
        key: "pct",
        label: "Percent",
        value: `${scorePct}%`,
        high: celebrate && scorePct > 0,
      },
    ],
    [report, celebrate, scorePct]
  );

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border shadow-xl shadow-slate-900/15 ${
        celebrate
          ? "border-amber-400/60 ring-2 ring-amber-400/35"
          : "border-slate-800/40"
      }`}
    >
      <div className="hero-grid relative overflow-hidden rounded-2xl">
        {/* Phase 1: confetti/fireworks on the results header */}
        {celebrate ? <HeaderCelebration /> : null}
        {/* Phase 2 (~1s later): full-screen bursts from every edge */}
        {celebrate ? <FullscreenCelebration delayMs={1500} /> : null}

        <div
          className={`pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full blur-3xl ${orb}`}
        />
        <div className="pointer-events-none absolute -bottom-16 left-1/4 h-36 w-36 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="pointer-events-none absolute right-1/3 top-1/2 h-28 w-28 -translate-y-1/2 rounded-full bg-violet-500/10 blur-3xl" />
        {celebrate ? (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-amber-400/15 via-transparent to-teal-400/10" />
        ) : null}

        <div className="relative z-10 px-5 py-5 sm:px-6 sm:py-6">
          <p
            className={`inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] ${badge}`}
          >
            <span className="h-1 w-1 rounded-full bg-current opacity-80" />
            {modeLabel} complete · {contestName}
            {timedOut ? " · time expired" : ""}
          </p>

          <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1">
            <h2
              className={`text-3xl font-bold tracking-tight text-white ${
                celebrate ? "hs-score-pop" : ""
              }`}
            >
              Score: {report.totalScore}
              <span className="text-lg font-medium text-white/45">
                {" "}
                / {report.maxPossible} max
              </span>
            </h2>
            {celebrate ? (
              <span className="hs-badge-bounce mb-1 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-400/35 to-orange-400/30 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-50 shadow-lg shadow-amber-500/30">
                🎉 New high score!
              </span>
            ) : null}
          </div>

          {timedOut ? (
            <p className="mt-2 text-sm text-amber-200/90">
              Time ran out — your quiz was submitted automatically.
            </p>
          ) : null}

          {previousBest != null && celebrate ? (
            <p className="mt-1.5 text-xs font-medium text-amber-200/90">
              Beat your best of {previousBest} — +
              {Math.round(report.totalScore - previousBest)} pts!
            </p>
          ) : previousBest != null && !celebrate ? (
            <p className="mt-1.5 text-xs text-white/50">
              Personal best: {previousBest}
              {report.totalScore === previousBest ? " (tied)" : ""}
            </p>
          ) : null}

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {stats.map((s) => (
              <BestStatChip
                key={s.key}
                label={s.label}
                value={s.value}
                sub={s.sub}
                sparkle={s.high}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Stat chip — static layout; PB chips keep edge sparkles only. */
function BestStatChip({
  label,
  value,
  sub,
  sparkle,
}: {
  label: string;
  value: string;
  sub?: string;
  sparkle?: boolean;
}) {
  return (
    <div
      className={`relative overflow-visible rounded-xl border px-3 py-2.5 ${
        sparkle
          ? "border-amber-300/70 bg-gradient-to-br from-amber-400/30 via-white/10 to-teal-400/25 shadow-lg shadow-amber-500/35"
          : "border-white/10 bg-white/5"
      }`}
    >
      {sparkle ? <ChipSparkleCanvas /> : null}
      <p className="relative z-[1] text-[10px] font-semibold uppercase tracking-wide text-white/50">
        {label}
        {sparkle ? (
          <span className="ml-1 inline-block text-amber-200">★</span>
        ) : null}
      </p>
      <p className="relative z-[1] text-lg font-bold tabular-nums text-white">
        {value}
        {sub ? (
          <span className="text-sm font-medium text-white/40">{sub}</span>
        ) : null}
      </p>
    </div>
  );
}

/**
 * Moving sparkles via canvas + rAF (CSS animations were static / blocked by OS reduced-motion).
 * Sparks orbit the chip edge and pulse in size.
 */
function ChipSparkleCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    type Spark = {
      angle: number;
      speed: number;
      radiusPad: number;
      size: number;
      phase: number;
      color: string;
    };

    const sparks: Spark[] = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      speed: 0.8 + (i % 4) * 0.25,
      radiusPad: 2 + (i % 3) * 3,
      size: 2.2 + (i % 3) * 1.1,
      phase: i * 0.4,
      color: COLORS[i % COLORS.length],
    }));

    let raf = 0;
    let running = true;
    const start = performance.now();

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Draw outside the chip a bit so orbit is visible
      const pad = 14;
      const w = wrap!.clientWidth + pad * 2;
      const h = wrap!.clientHeight + pad * 2;
      canvas!.width = Math.max(1, Math.floor(w * dpr));
      canvas!.height = Math.max(1, Math.floor(h * dpr));
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      canvas!.style.left = `${-pad}px`;
      canvas!.style.top = `${-pad}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    function frame(now: number) {
      if (!running || !ctx || !canvas) return;
      const t = (now - start) / 1000;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      // Ellipse orbit just outside the chip edge (no filled rect / no outline)
      const rx = w * 0.44;
      const ry = h * 0.42;

      for (const s of sparks) {
        const a = s.angle + t * s.speed;
        const pulse = 0.55 + 0.45 * Math.sin(t * 4 + s.phase);
        const x = cx + Math.cos(a) * (rx + s.radiusPad);
        const y = cy + Math.sin(a) * (ry + s.radiusPad);
        const size = s.size * (0.7 + pulse);

        ctx.save();
        ctx.globalAlpha = 0.35 + pulse * 0.65;
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        // 4-point sparkle (diamond cross) — points only, no box fill
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * 0.35, y);
        ctx.lineTo(x, y + size);
        ctx.lineTo(x - size * 0.35, y);
        ctx.closePath();
        ctx.fill();
        // Core glow
        ctx.shadowBlur = 4;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(x, y, size * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute inset-0 z-0 overflow-visible"
      aria-hidden
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute"
        aria-hidden
      />
    </div>
  );
}

function pushBurst(
  particles: Particle[],
  x: number,
  y: number,
  n: number,
  power: number
) {
  for (let i = 0; i < n; i++) {
    const angle = (Math.PI * 2 * i) / n + Math.random() * 0.45;
    const speed = power * (0.5 + Math.random() * 0.95);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - Math.random() * 2.5,
      g: 0.07 + Math.random() * 0.07,
      life: 1,
      maxLife: 0.85 + Math.random() * 1.1,
      size: 4 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      kind:
        Math.random() > 0.55 ? "rect" : Math.random() > 0.4 ? "circle" : "spark",
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.35,
    });
  }
}

/** Emit particles inward from all four screen edges (high-power secondary blast) */
function pushEdgeExplosions(particles: Particle[], w: number, h: number) {
  const perEdge = 64;
  // Top → down
  for (let i = 0; i < perEdge; i++) {
    particles.push({
      x: (w * i) / perEdge + Math.random() * 16,
      y: -12,
      vx: (Math.random() - 0.5) * 7,
      vy: 8 + Math.random() * 14,
      g: 0.05,
      life: 1,
      maxLife: 1.5 + Math.random() * 1.1,
      size: 5 + Math.random() * 8,
      color: COLORS[i % COLORS.length],
      kind: Math.random() > 0.5 ? "rect" : "circle",
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.45,
    });
  }
  // Bottom → up
  for (let i = 0; i < perEdge; i++) {
    particles.push({
      x: (w * i) / perEdge + Math.random() * 16,
      y: h + 12,
      vx: (Math.random() - 0.5) * 7,
      vy: -(10 + Math.random() * 16),
      g: 0.04,
      life: 1,
      maxLife: 1.5 + Math.random() * 1.1,
      size: 5 + Math.random() * 8,
      color: COLORS[(i + 3) % COLORS.length],
      kind: Math.random() > 0.5 ? "rect" : "circle",
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.45,
    });
  }
  // Left → right
  for (let i = 0; i < perEdge; i++) {
    particles.push({
      x: -12,
      y: (h * i) / perEdge + Math.random() * 16,
      vx: 10 + Math.random() * 16,
      vy: (Math.random() - 0.5) * 7,
      g: 0.05,
      life: 1,
      maxLife: 1.5 + Math.random() * 1.1,
      size: 5 + Math.random() * 8,
      color: COLORS[(i + 5) % COLORS.length],
      kind: Math.random() > 0.5 ? "rect" : "spark",
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.45,
    });
  }
  // Right → left
  for (let i = 0; i < perEdge; i++) {
    particles.push({
      x: w + 12,
      y: (h * i) / perEdge + Math.random() * 16,
      vx: -(10 + Math.random() * 16),
      vy: (Math.random() - 0.5) * 7,
      g: 0.05,
      life: 1,
      maxLife: 1.5 + Math.random() * 1.1,
      size: 5 + Math.random() * 8,
      color: COLORS[(i + 7) % COLORS.length],
      kind: Math.random() > 0.5 ? "rect" : "spark",
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.45,
    });
  }
  // Corner fireworks — denser + higher power
  pushBurst(particles, 50, 50, 75, 13);
  pushBurst(particles, w - 50, 50, 75, 13);
  pushBurst(particles, 50, h - 50, 75, 13);
  pushBurst(particles, w - 50, h - 50, 75, 13);
  // Extra mid-edge cannons
  pushBurst(particles, w * 0.5, 30, 60, 12);
  pushBurst(particles, w * 0.5, h - 30, 60, 12);
  pushBurst(particles, 30, h * 0.5, 60, 12);
  pushBurst(particles, w - 30, h * 0.5, 60, 12);
  // Center cross-bursts
  pushBurst(particles, w * 0.5, h * 0.4, 100, 15);
  pushBurst(particles, w * 0.28, h * 0.5, 70, 12);
  pushBurst(particles, w * 0.72, h * 0.5, 70, 12);
  pushBurst(particles, w * 0.5, h * 0.62, 65, 11);
}

function runParticleLoop(
  canvas: HTMLCanvasElement,
  opts: {
    totalMs: number;
    flash?: boolean;
    fullscreen?: boolean;
    onReady: (api: {
      burst: (x: number, y: number, n: number, power: number) => void;
      edgeBlast: () => void;
      size: () => { w: number; h: number };
    }) => void;
  }
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let raf = 0;
  let running = true;
  const particles: Particle[] = [];
  const start = performance.now();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = canvas.parentElement;
    const isFixed = opts.fullscreen || canvas.style.position === "fixed";
    const cw = isFixed
      ? window.innerWidth
      : parent?.clientWidth || window.innerWidth;
    const ch = isFixed
      ? window.innerHeight
      : parent?.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(cw * dpr));
    canvas.height = Math.max(1, Math.floor(ch * dpr));
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  const onResize = () => resize();
  window.addEventListener("resize", onResize);

  const size = () => ({
    w: canvas.clientWidth || window.innerWidth,
    h: canvas.clientHeight || window.innerHeight,
  });

  opts.onReady({
    burst: (x, y, n, power) => pushBurst(particles, x, y, n, power),
    edgeBlast: () => {
      const { w, h } = size();
      pushEdgeExplosions(particles, w, h);
    },
    size,
  });

  let last = performance.now();
  function frame(now: number) {
    if (!running || !ctx) return;
    const dt = Math.min(32, now - last) / 16.67;
    last = now;
    const elapsed = now - start;
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    ctx.clearRect(0, 0, cw, ch);

    if (opts.flash && elapsed < 450) {
      const a = (1 - elapsed / 450) * 0.4;
      ctx.fillStyle = `rgba(251, 191, 36, ${a})`;
      ctx.fillRect(0, 0, cw, ch);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += p.g * dt;
      p.vx *= 0.995;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt / (p.maxLife * 60);

      if (p.life <= 0 || p.y > ch + 60 || p.x < -60 || p.x > cw + 60) {
        particles.splice(i, 1);
        continue;
      }

      const alpha = Math.max(0, Math.min(1, p.life));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.kind === "spark" ? 14 : 8;

      if (p.kind === "circle" || p.kind === "spark") {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.55);
      }
      ctx.restore();
    }

    if (elapsed < opts.totalMs) {
      raf = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, cw, ch);
    }
  }

  raf = requestAnimationFrame(frame);

  return () => {
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
  };
}

/** Phase 1 — big burst on the results header */
function HeaderCelebration() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return runParticleLoop(canvas, {
      totalMs: reduced ? 2200 : 4000,
      flash: true,
      onReady: ({ burst, size }) => {
        const { w, h } = size();
        // Immediate header explosions
        burst(w * 0.18, h * 0.55, reduced ? 40 : 70, 7);
        burst(w * 0.5, h * 0.4, reduced ? 50 : 90, 9);
        burst(w * 0.82, h * 0.55, reduced ? 40 : 70, 7);
        // Second hit inside header
        window.setTimeout(() => {
          const s = size();
          burst(s.w * 0.35, s.h * 0.45, 55, 8);
          burst(s.w * 0.65, s.h * 0.5, 55, 8);
        }, 400);
      },
    });
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-[6] h-full w-full"
      aria-hidden
    />
  );
}

/**
 * Phase 2 — full viewport confetti from all sides (~1s after header).
 * Portaled to document.body so it covers the whole screen.
 */
function FullscreenCelebration({ delayMs = 1000 }: { delayMs?: number }) {
  const [ready, setReady] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), delayMs);
    return () => window.clearTimeout(t);
  }, [delayMs]);

  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const timers: number[] = [];
    const stop = runParticleLoop(canvas, {
      totalMs: reduced ? 3000 : 7000,
      flash: true,
      fullscreen: true,
      onReady: ({ burst, edgeBlast, size }) => {
        // Full-screen secondary blast — denser, faster, multi-wave
        edgeBlast();
        // Immediate double-punch so it feels explosive on entry
        if (!reduced) {
          timers.push(window.setTimeout(() => edgeBlast(), 80));
        }
        if (!reduced) {
          timers.push(
            window.setTimeout(() => {
              const s = size();
              burst(s.w * 0.5, s.h * 0.42, 140, 16);
              edgeBlast();
            }, 500),
            window.setTimeout(() => {
              const s = size();
              burst(s.w * 0.2, s.h * 0.3, 90, 14);
              burst(s.w * 0.8, s.h * 0.3, 90, 14);
              burst(s.w * 0.5, s.h * 0.55, 120, 15);
              edgeBlast();
            }, 1100),
            window.setTimeout(() => {
              const s = size();
              burst(s.w * 0.35, s.h * 0.4, 100, 14);
              burst(s.w * 0.65, s.h * 0.4, 100, 14);
              edgeBlast();
            }, 1800),
            window.setTimeout(() => {
              const s = size();
              burst(s.w * 0.5, s.h * 0.45, 150, 17);
            }, 2600)
          );
        }
      },
    });

    return () => {
      stop();
      for (const t of timers) window.clearTimeout(t);
    };
  }, [ready]);

  if (!ready || typeof document === "undefined") return null;

  return createPortal(
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[200]"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
      }}
      aria-hidden
    />,
    document.body
  );
}
