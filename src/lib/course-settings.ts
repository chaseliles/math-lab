import type { ContestType } from "@prisma/client";
import { PACKS } from "@/lib/contest-packs";
import { CONTESTS, CONTEST_LIST } from "@/lib/contests";
import { contestPack } from "@/lib/contest-packs";

/** Preset themes instructors can assign per contest (Math / Calc / NS). */
export type ThemeId =
  | "indigo"
  | "violet"
  | "teal"
  | "cyan"
  | "emerald"
  | "sky"
  | "amber"
  | "rose"
  | "slate";

/**
 * Full visual theme for a contest “subcourse” — light chips, dark headers,
 * session jump buttons, card top bars.
 */
export type ContestTheme = {
  id: ThemeId;
  label: string;
  /** Card top bar / solid CTAs */
  gradient: string;
  /** PageHero titleAccent gradient (light on dark) */
  titleGradient: string;
  /** PageHero / session badge text */
  badge: string;
  /** Light surfaces: chips on white cards */
  soft: string;
  ring: string;
  /** Glow dot in hero badge */
  dot: string;
  /** Hero orbs */
  orbA: string;
  orbB: string;
  /** Session jump — current problem */
  jumpActive: string;
  /** Session jump — answered */
  jumpFilled: string;
  /** Stat value color on dark hero */
  statTone: string;
};

export const THEME_PRESETS: Record<ThemeId, ContestTheme> = {
  indigo: {
    id: "indigo",
    label: "Indigo",
    gradient: "from-indigo-600 to-blue-600",
    titleGradient: "from-indigo-300 via-blue-300 to-cyan-200",
    badge: "text-indigo-300",
    soft: "border-indigo-200 bg-indigo-50 text-indigo-800",
    ring: "ring-indigo-400/40",
    dot: "bg-indigo-400 shadow-[0_0_6px_rgba(129,140,248,0.8)]",
    orbA: "bg-indigo-400/20",
    orbB: "bg-blue-500/16",
    jumpActive: "bg-indigo-500 text-white",
    jumpFilled: "bg-indigo-500/25 text-indigo-100",
    statTone: "text-indigo-300",
  },
  violet: {
    id: "violet",
    label: "Violet",
    gradient: "from-violet-600 to-indigo-600",
    titleGradient: "from-violet-300 via-indigo-300 to-fuchsia-200",
    badge: "text-violet-300",
    soft: "border-violet-200 bg-violet-50 text-violet-800",
    ring: "ring-violet-400/40",
    dot: "bg-violet-400 shadow-[0_0_6px_rgba(167,139,250,0.85)]",
    orbA: "bg-violet-400/20",
    orbB: "bg-indigo-500/16",
    jumpActive: "bg-violet-500 text-white",
    jumpFilled: "bg-violet-500/25 text-violet-100",
    statTone: "text-violet-300",
  },
  teal: {
    id: "teal",
    label: "Teal",
    gradient: "from-teal-600 to-cyan-600",
    titleGradient: "from-teal-300 via-cyan-300 to-emerald-200",
    badge: "text-teal-300",
    soft: "border-teal-200 bg-teal-50 text-teal-800",
    ring: "ring-teal-400/40",
    dot: "bg-teal-400 shadow-[0_0_6px_rgba(45,212,191,0.8)]",
    orbA: "bg-teal-400/20",
    orbB: "bg-cyan-500/16",
    jumpActive: "bg-teal-500 text-white",
    jumpFilled: "bg-teal-500/25 text-teal-100",
    statTone: "text-teal-300",
  },
  cyan: {
    id: "cyan",
    label: "Cyan",
    gradient: "from-cyan-600 to-sky-600",
    titleGradient: "from-cyan-300 via-sky-300 to-blue-200",
    badge: "text-cyan-300",
    soft: "border-cyan-200 bg-cyan-50 text-cyan-800",
    ring: "ring-cyan-400/40",
    dot: "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]",
    orbA: "bg-cyan-400/20",
    orbB: "bg-sky-500/16",
    jumpActive: "bg-cyan-500 text-white",
    jumpFilled: "bg-cyan-500/25 text-cyan-100",
    statTone: "text-cyan-300",
  },
  emerald: {
    id: "emerald",
    label: "Emerald",
    gradient: "from-emerald-600 to-teal-600",
    titleGradient: "from-emerald-300 via-teal-300 to-cyan-200",
    badge: "text-emerald-300",
    soft: "border-emerald-200 bg-emerald-50 text-emerald-800",
    ring: "ring-emerald-400/40",
    dot: "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]",
    orbA: "bg-emerald-400/20",
    orbB: "bg-teal-500/16",
    jumpActive: "bg-emerald-500 text-white",
    jumpFilled: "bg-emerald-500/25 text-emerald-100",
    statTone: "text-emerald-300",
  },
  sky: {
    id: "sky",
    label: "Sky",
    gradient: "from-sky-600 to-indigo-600",
    titleGradient: "from-sky-300 via-blue-300 to-indigo-200",
    badge: "text-sky-300",
    soft: "border-sky-200 bg-sky-50 text-sky-800",
    ring: "ring-sky-400/40",
    dot: "bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]",
    orbA: "bg-sky-400/20",
    orbB: "bg-indigo-500/16",
    jumpActive: "bg-sky-500 text-white",
    jumpFilled: "bg-sky-500/25 text-sky-100",
    statTone: "text-sky-300",
  },
  amber: {
    id: "amber",
    label: "Amber",
    gradient: "from-amber-500 to-orange-600",
    titleGradient: "from-amber-300 via-orange-300 to-rose-200",
    badge: "text-amber-300",
    soft: "border-amber-200 bg-amber-50 text-amber-900",
    ring: "ring-amber-400/40",
    dot: "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]",
    orbA: "bg-amber-400/20",
    orbB: "bg-orange-500/16",
    jumpActive: "bg-amber-500 text-white",
    jumpFilled: "bg-amber-500/25 text-amber-100",
    statTone: "text-amber-300",
  },
  rose: {
    id: "rose",
    label: "Rose",
    gradient: "from-rose-600 to-pink-600",
    titleGradient: "from-rose-300 via-pink-300 to-fuchsia-200",
    badge: "text-rose-300",
    soft: "border-rose-200 bg-rose-50 text-rose-800",
    ring: "ring-rose-400/40",
    dot: "bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.8)]",
    orbA: "bg-rose-400/20",
    orbB: "bg-pink-500/16",
    jumpActive: "bg-rose-500 text-white",
    jumpFilled: "bg-rose-500/25 text-rose-100",
    statTone: "text-rose-300",
  },
  slate: {
    id: "slate",
    label: "Slate",
    gradient: "from-slate-600 to-slate-800",
    titleGradient: "from-slate-200 via-slate-300 to-indigo-200",
    badge: "text-slate-300",
    soft: "border-slate-200 bg-slate-50 text-slate-700",
    ring: "ring-slate-400/40",
    dot: "bg-slate-300 shadow-[0_0_6px_rgba(148,163,184,0.7)]",
    orbA: "bg-slate-400/16",
    orbB: "bg-indigo-500/12",
    jumpActive: "bg-slate-200 text-slate-900",
    jumpFilled: "bg-white/20 text-slate-100",
    statTone: "text-slate-300",
  },
};

export const THEME_LIST = Object.values(THEME_PRESETS);

/** Defaults align with existing contest brand colors */
export const DEFAULT_CONTEST_THEMES: Record<ContestType, ThemeId> =
  Object.fromEntries(Object.values(PACKS).map((p) => [p.id, p.themeId])) as Record<
    ContestType,
    ThemeId
  >;

export type TopicSettings = {
  enabled: boolean;
  learnCount: number;
  drillCount: number;
  notes: string;
};

export type ContestSettings = {
  enabled: boolean;
  themeId: ThemeId;
  topics: Record<string, TopicSettings>;
};

export type CourseSettings = {
  contests: Partial<Record<ContestType, ContestSettings>>;
};

function defaultTopic(): TopicSettings {
  return {
    enabled: true,
    learnCount: 5,
    drillCount: 8,
    notes: "",
  };
}

export function defaultContestSettings(contest: ContestType): ContestSettings {
  const topics: Record<string, TopicSettings> = {};
  for (const t of CONTESTS[contest].topics) {
    topics[t] = defaultTopic();
  }
  return {
    enabled: contestPack(contest).enabledByDefault !== false,
    themeId: DEFAULT_CONTEST_THEMES[contest],
    topics,
  };
}

export function defaultCourseSettings(): CourseSettings {
  const contests: CourseSettings["contests"] = {};
  for (const c of CONTEST_LIST) {
    contests[c.id] = defaultContestSettings(c.id);
  }
  return { contests };
}

export function parseCourseSettings(raw: string | null | undefined): CourseSettings {
  const base = defaultCourseSettings();
  if (!raw || raw === "{}") return base;
  try {
    const parsed = JSON.parse(raw) as CourseSettings;
    if (!parsed?.contests || typeof parsed.contests !== "object") return base;

    for (const c of CONTEST_LIST) {
      const incoming = parsed.contests[c.id];
      if (!incoming) continue;
      const def = base.contests[c.id]!;
      const themeId = (
        THEME_PRESETS[incoming.themeId as ThemeId]
          ? incoming.themeId
          : def.themeId
      ) as ThemeId;

      const topics: Record<string, TopicSettings> = { ...def.topics };
      if (incoming.topics && typeof incoming.topics === "object") {
        for (const [name, t] of Object.entries(incoming.topics)) {
          if (!t || typeof t !== "object") continue;
          topics[name] = {
            enabled: t.enabled !== false,
            learnCount: Math.min(30, Math.max(1, Number(t.learnCount) || 5)),
            drillCount: Math.min(40, Math.max(1, Number(t.drillCount) || 8)),
            notes: String(t.notes || "").slice(0, 500),
          };
        }
      }
      for (const name of CONTESTS[c.id].topics) {
        if (!topics[name]) topics[name] = defaultTopic();
      }

      base.contests[c.id] = {
        enabled: incoming.enabled !== false,
        themeId,
        topics,
      };
    }
    return base;
  } catch {
    return base;
  }
}

export function getContestTheme(
  settings: CourseSettings | null | undefined,
  contest: ContestType
): ContestTheme {
  const id =
    settings?.contests?.[contest]?.themeId || DEFAULT_CONTEST_THEMES[contest];
  return THEME_PRESETS[id] || THEME_PRESETS.indigo;
}

/** Map contest theme → PageHero palette override */
export function themeToHeroPalette(theme: ContestTheme) {
  return {
    badge: theme.badge,
    dot: theme.dot,
    gradient: theme.titleGradient,
    orbA: theme.orbA,
    orbB: theme.orbB,
  };
}

export function enabledContests(settings: CourseSettings): ContestType[] {
  return CONTEST_LIST.filter(
    (c) => settings.contests[c.id]?.enabled !== false
  ).map((c) => c.id);
}

export function enabledTopics(
  settings: CourseSettings,
  contest: ContestType
): string[] {
  const cs = settings.contests[contest];
  if (!cs || cs.enabled === false) return [];
  return CONTESTS[contest].topics.filter(
    (t) => cs.topics[t]?.enabled !== false
  );
}

export function topicCounts(
  settings: CourseSettings,
  contest: ContestType,
  topic: string
): { learnCount: number; drillCount: number } {
  const t = settings.contests[contest]?.topics[topic];
  return {
    learnCount: t?.learnCount ?? 5,
    drillCount: t?.drillCount ?? 8,
  };
}

export function serializeCourseSettings(settings: CourseSettings): string {
  return JSON.stringify(settings);
}
