/**
 * Dashboard panel registry.
 *
 * To add a new panel site-wide:
 * 1. Register a PanelDefinition here (id, title, surfaces, defaults).
 * 2. Implement the panel component under components/dashboard/panels/.
 * 3. Map the id → component in components/dashboard/panel-render.tsx.
 *
 * Layouts are stored per user in User.prefsJson.dashboards[surface].
 */

export type DashboardSurface =
  | "instructor_class"
  | "student_progress"
  | "instructor_home"
  | "student_home";

export type PanelSpan = "main" | "side" | "full";

export type PanelDefinition = {
  id: string;
  title: string;
  description: string;
  /** Which dashboards may host this panel */
  surfaces: DashboardSurface[];
  defaultEnabled: boolean;
  /** Lower = higher on the page within its span column */
  defaultOrder: number;
  defaultSpan: PanelSpan;
  /** What data bag the panel needs */
  data: "class" | "student" | "none";
};

/**
 * Canonical catalog. IDs are stable — do not rename without a layout migration.
 */
export const PANEL_CATALOG: PanelDefinition[] = [
  // ── Instructor class board ──────────────────────────────────────────
  {
    id: "class_topic_heatmap",
    title: "Mastery map",
    description: "Heatmap of student accuracy by topic.",
    surfaces: ["instructor_class"],
    defaultEnabled: true,
    defaultOrder: 5,
    defaultSpan: "full",
    data: "class",
  },
  {
    id: "class_effort_scatter",
    title: "Effort vs skill",
    description: "Practice time versus accuracy for each student.",
    surfaces: ["instructor_class"],
    defaultEnabled: true,
    defaultOrder: 20,
    defaultSpan: "main",
    data: "class",
  },
  {
    id: "class_weak_spots",
    title: "Class weak spots",
    description: "Topics with the lowest class-average accuracy.",
    surfaces: ["instructor_class"],
    defaultEnabled: true,
    defaultOrder: 30,
    defaultSpan: "main",
    data: "class",
  },
  {
    id: "class_student_inspector",
    title: "Selected student",
    description: "Detail card for the student picked on the board.",
    surfaces: ["instructor_class"],
    defaultEnabled: true,
    defaultOrder: 40,
    defaultSpan: "main",
    data: "class",
  },
  {
    id: "class_ranking",
    title: "Class ranking",
    description: "Filterable student leaderboard (accuracy, time, XP, needs help).",
    surfaces: ["instructor_class"],
    defaultEnabled: true,
    defaultOrder: 10,
    defaultSpan: "side",
    data: "class",
  },

  // ── Student / instructor single-student performance ─────────────────
  {
    id: "focus_plan",
    title: "Focus plan",
    description: "Smart next practice set from graded work.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 10,
    defaultSpan: "full",
    data: "student",
  },
  {
    id: "subject_ranking",
    title: "Subject ranking",
    description: "Contest-level mastery cards.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 20,
    defaultSpan: "full",
    data: "student",
  },
  {
    id: "topic_ranking",
    title: "Topic ranking",
    description: "Per-topic accuracy, trend, and practice links.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 30,
    defaultSpan: "full",
    data: "student",
  },
  {
    id: "struggles",
    title: "Struggles",
    description: "Topics that need the most attention.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 40,
    defaultSpan: "main",
    data: "student",
  },
  {
    id: "strengths",
    title: "Strengths",
    description: "Topics the learner has already locked in.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 41,
    defaultSpan: "side",
    data: "student",
  },
  {
    id: "most_missed",
    title: "Questions most missed",
    description: "Problem items with repeated wrong answers.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 50,
    defaultSpan: "main",
    data: "student",
  },
  {
    id: "most_mastered",
    title: "Questions you nail",
    description: "Problem items with consistent correct answers.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 51,
    defaultSpan: "side",
    data: "student",
  },
  {
    id: "recent_sessions",
    title: "Recent sessions",
    description: "Latest submitted practice and contest runs.",
    surfaces: ["student_progress"],
    defaultEnabled: true,
    defaultOrder: 60,
    defaultSpan: "full",
    data: "student",
  },
];

export const PANEL_BY_ID = Object.fromEntries(
  PANEL_CATALOG.map((p) => [p.id, p])
) as Record<string, PanelDefinition>;

export function panelsForSurface(surface: DashboardSurface): PanelDefinition[] {
  return PANEL_CATALOG.filter((p) => p.surfaces.includes(surface));
}
