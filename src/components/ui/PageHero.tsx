import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { PageShellMotion } from "./PageShellMotion";
import "./page-hero.css";

export type HeroAccent =
  | "brand"
  | "content"
  | "ai"
  | "classroom"
  | "issues"
  | "ops"
  | "student"
  | "admin"
  | "contest"
  /** Practice modes */
  | "learn"
  | "drill"
  | "speed"
  | "fullTest";

export type HeroStat = {
  label: string;
  value: string | number;
  /** tailwind text color for the value, e.g. text-teal-300 */
  tone?: string;
};

/** Kept so existing call sites type-check. Visual accents are unused. */
export type HeroPalette = {
  badge: string;
  dot: string;
  gradient: string;
  orbA: string;
  orbB: string;
};

export function PageHero({
  badge,
  title,
  titleAccent,
  description,
  stats,
  actions,
  children,
  className = "",
  compact = false,
}: {
  badge: string;
  title: string;
  titleAccent?: string;
  description?: ReactNode;
  stats?: HeroStat[];
  actions?: ReactNode;
  children?: ReactNode;
  accent?: HeroAccent;
  palette?: HeroPalette | null;
  className?: string;
  compact?: boolean;
}) {
  return (
    <>
      <header className={cn("page-head", compact && "page-head-compact", className)}>
        <div className="page-head-copy">
          {badge ? <p className="page-head-kicker">{badge}</p> : null}
          <h1>
            {title}
            {titleAccent ? ` ${titleAccent}` : ""}
          </h1>
          {description ? <div className="page-head-lede">{description}</div> : null}
        </div>
        {actions ? <div className="page-head-actions">{actions}</div> : null}
      </header>
      {stats && stats.length > 0 ? (
        <ul className="page-head-stats">
          {stats.map((s) => (
            <li key={s.label}>
              <b>{s.value}</b>
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      {children ? <div className="page-head-dock">{children}</div> : null}
    </>
  );
}

/** Page wrapper with studio entrance animation */
export function PageShell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <PageShellMotion className={className}>{children}</PageShellMotion>;
}

/** Slate inset tray so white cards / tables pop (Studio problem list) */
export function ContentWell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "studio-well",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Section label above grids — matches Content Studio list headers */
export function SectionHeading({
  title,
  action,
  className = "",
}: {
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-2.5 flex flex-wrap items-end justify-between gap-2",
        className
      )}
    >
      <h2 className="studio-section-title">{title}</h2>
      {action}
    </div>
  );
}

/**
 * Content Studio-style hero action column: full-width glass buttons stacked
 * on the right of every page hero.
 */
export function HeroActions({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("page-head-actions", className)}>
      {children}
    </div>
  );
}

const heroActionBase = "lab-pill";

function heroActionTone(active?: boolean) {
  return active ? "lab-pill-solid" : "lab-pill-ghost";
}

/** Glass action button matching Content Studio dock controls */
export function HeroActionButton({
  children,
  active = false,
  icon,
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type={type}
      className={cn(heroActionBase, heroActionTone(active), className)}
      {...props}
    >
      {icon !== undefined ? <span aria-hidden>{icon}</span> : null}
      {children}
    </button>
  );
}

/** Glass action link (same look as HeroActionButton) */
export function HeroActionLink({
  href,
  children,
  active = false,
  icon,
  className = "",
}: {
  href: string;
  children: ReactNode;
  active?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(heroActionBase, heroActionTone(active), className)}
    >
      {icon !== undefined ? <span aria-hidden>{icon}</span> : null}
      {children}
    </Link>
  );
}
