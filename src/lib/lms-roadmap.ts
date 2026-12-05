/**
 * LMS capability map — what exists today vs what still needs product UI.
 * Schema already has Course → Module → Lesson → Resource and Assignment
 * (+ AssignmentProblem, ScoringPack, AttemptSession.assignmentId).
 */

export type LmsStatus = "live" | "partial" | "planned";

export type LmsCapability = {
  id: string;
  title: string;
  summary: string;
  status: LmsStatus;
  /** Instructor route for this capability (hub or builder) */
  href: string;
  /** What already works in the product */
  have: string[];
  /** What still needs building */
  missing: string[];
  /** DB / code anchors instructors can rely on */
  foundation: string;
};

export const LMS_STATUS_LABEL: Record<LmsStatus, string> = {
  live: "Live",
  partial: "Partial",
  planned: "Planned",
};

export const LMS_CAPABILITIES: LmsCapability[] = [
  {
    id: "courses",
    title: "Courses & roster",
    summary: "Classes, join codes, contest/topic config, enrollments.",
    status: "live",
    href: "/instructor/courses",
    have: [
      "Create courses and join codes",
      "Per-contest themes and topic enablement",
      "Student enrollments",
      "Class performance dashboard",
    ],
    missing: ["Bulk roster import", "Sections / periods inside one school year"],
    foundation: "Course, Enrollment, course settings JSON",
  },
  {
    id: "problem-bank",
    title: "Problem bank",
    summary: "Import, edit, publish contest problems with wiki and grading.",
    status: "live",
    href: "/instructor/content",
    have: [
      "PDF import + Content Studio",
      "Publish / draft workflow",
      "Solutions, wiki, images, answer types",
      "Mock test assembly from bank",
    ],
    missing: ["Tag problems as quiz-only vs contest-style", "Lesson-scoped banks"],
    foundation: "ProblemBankItem, ImportJob, scoring packs",
  },
  {
    id: "self-practice",
    title: "Self-paced practice",
    summary: "Students train freely (Learn / Drill / Speed / full mocks).",
    status: "live",
    href: "/app",
    have: [
      "Train hub with focus plan",
      "Timed full mock tests",
      "Progress and mastery dashboards",
      "AI tutor + problem wiki",
    ],
    missing: ["Required work assigned by teacher (see Assignments)"],
    foundation: "AttemptSession, PracticeMode, student performance",
  },
  {
    id: "lessons",
    title: "Lessons with activities",
    summary:
      "Structured modules: teach → practice → check. Not free-form train only.",
    status: "planned",
    href: "/instructor/lms/lessons",
    have: [
      "Schema: Module → Lesson → Resource",
      "Resource kinds: video, link, file, formula, shortcut, test",
      "Student videos/shortcuts libraries (global, not lesson-bound)",
    ],
    missing: [
      "Curriculum builder UI (modules & lessons)",
      "Activity blocks (read, watch, drill N, mini-quiz, checkpoint)",
      "Publish lesson to course roster",
      "Student lesson player + completion",
      "Gate next lesson on activity completion",
    ],
    foundation: "Module, Lesson, Resource (PublishState)",
  },
  {
    id: "assignments",
    title: "Assignments",
    summary: "Assign problem sets with due dates, attempts, and gradebook rows.",
    status: "planned",
    href: "/instructor/lms/assignments",
    have: [
      "Schema: Assignment + AssignmentProblem",
      "Link to course and optional lesson",
      "Mode, topic filter, time limit, scoring pack",
      "Sessions can attach assignmentId",
    ],
    missing: [
      "Assignment authoring UI",
      "Pick problems or “random from bank” rules",
      "Due dates, late policy, max attempts",
      "Publish / unassign to roster",
      "Student “Classwork” submission flow",
      "Gradebook columns and return feedback",
    ],
    foundation: "Assignment, AssignmentProblem, AttemptSession.assignmentId",
  },
  {
    id: "quizzes",
    title: "Quizzes",
    summary: "Short formative checks — fewer items, quick turnaround.",
    status: "planned",
    href: "/instructor/lms/assessments?kind=quiz",
    have: [
      "Same assignment backbone can host short sets",
      "Timed sessions already exist for practice modes",
    ],
    missing: [
      "Quiz type (vs homework vs full test)",
      "Show answers after submit / after due",
      "Retake rules and best-score policy",
      "In-lesson “check for understanding” activity",
    ],
    foundation: "Assignment mode + problem count; extend with assessmentKind",
  },
  {
    id: "tests",
    title: "Tests & exams",
    summary: "Summative exams — full-length or custom, scored for the gradebook.",
    status: "partial",
    href: "/instructor/lms/assessments?kind=test",
    have: [
      "Student full mock tests (official-style assembly)",
      "Scoring packs and contest rules",
      "Instructor session review for practice attempts",
    ],
    missing: [
      "Teacher-authored test from fixed problem list",
      "Schedule open/close window",
      "Lockdown options (no tutor, hide wiki)",
      "Gradebook export and curve tools",
      "Class test results board",
    ],
    foundation: "Mock assembly + Assignment; gradebook still missing",
  },
  {
    id: "gradebook",
    title: "Gradebook",
    summary: "One place for assignment/quiz/test scores per student.",
    status: "planned",
    href: "/instructor/lms#gradebook",
    have: [
      "Per-session scores and XP",
      "Student progress analytics",
      "Instructor student detail dashboards",
    ],
    missing: [
      "Assignment-level grade columns",
      "Weights (homework / quiz / test)",
      "CSV export for SIS",
      "Missing / late / excused statuses",
    ],
    foundation: "AttemptSession scores; no AssignmentSubmission model yet",
  },
];

export function lmsStatusCounts(caps = LMS_CAPABILITIES) {
  return {
    live: caps.filter((c) => c.status === "live").length,
    partial: caps.filter((c) => c.status === "partial").length,
    planned: caps.filter((c) => c.status === "planned").length,
    total: caps.length,
  };
}
