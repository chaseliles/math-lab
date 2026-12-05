/**
 * Product tour / demo map — single source of truth for in-app guided demos.
 *
 * When you add or rename a major feature:
 * 1. Update the matching step(s) below
 * 2. Bump `TOUR_UPDATED` (YYYY-MM-DD)
 * 3. Keep `navHighlight` in sync with Shell nav labels/hrefs
 */

export type TourAudience = "student" | "instructor";

/** How the top nav should flash/expand for this step */
export type TourNavHighlight = {
  /** Open this dropdown label first (must match NavGroup.dropdown.label) */
  dropdown?: string;
  /** Flash this link href (top-level or dropdown item) */
  href?: string;
  /** Flash a special control by data-nav-id (e.g. student-view toggle) */
  navId?: string;
};

export type TourStep = {
  id: string;
  title: string;
  /** One-line “where to go” */
  where: string;
  /** What students/instructors do here */
  body: string;
  href: string;
  /** Optional second link (e.g. alternate entry) */
  hrefAlt?: { label: string; href: string };
  /** Category chip */
  group: string;
  /** Nav pulse / expand when this step is selected */
  navHighlight?: TourNavHighlight;
};

export type TourTrack = {
  audience: TourAudience;
  title: string;
  subtitle: string;
  steps: TourStep[];
};

/** Bump when tour content changes */
export const TOUR_UPDATED = "2026-08-18";

export const STUDENT_TOUR: TourTrack = {
  audience: "student",
  title: "Student demo",
  subtitle:
    "Home is Today / Progress / History. Train is events and drills. Tests are mocks and classwork. Library is shortcuts and videos.",
  steps: [
    {
      id: "home",
      title: "Home (your progress)",
      where: "Nav → Home",
      body: "Landing after login: Today (what next), Progress, and History. Pick events first so the plan only covers what you compete in.",
      href: "/app",
      group: "Start",
      navHighlight: { href: "/app" },
    },
    {
      id: "contests",
      title: "My events",
      where: "Train → My events",
      body: "Pick Number Sense, Calculator Applications, or Mathematics. Home, mocks, and classwork then follow those events.",
      href: "/app/contests",
      group: "Train",
      navHighlight: { dropdown: "Train", href: "/app/contests" },
    },
    {
      id: "train",
      title: "Train by topic",
      where: "Train → a contest",
      body: "Learn, Drill, and Speed modes. Choose topics and difficulty for focused practice (not full-length exams).",
      href: "/app/train/mathematics",
      hrefAlt: {
        label: "Number Sense train",
        href: "/app/train/number-sense",
      },
      group: "Train",
      navHighlight: { dropdown: "Train", href: "/app/train/mathematics" },
    },
    {
      id: "mock",
      title: "Full mock",
      where: "Tests → Full mock",
      body: "Full-length, paper-style exams with official timing and scoring. Math is A–E multiple choice; Number Sense has no-erase blanks; Calculator cycles Numerical → Stated → Geometry, getting harder.",
      href: "/app/practice-tests",
      group: "Tests",
      navHighlight: { dropdown: "Tests", href: "/app/practice-tests" },
    },
    {
      id: "classwork",
      title: "Classwork",
      where: "Tests → Classwork",
      body: "Coach-assigned mocks and drills with due dates. Free practice stays under Train.",
      href: "/app/classwork",
      group: "Tests",
      navHighlight: { dropdown: "Tests", href: "/app/classwork" },
    },
    {
      id: "library",
      title: "Shortcuts",
      where: "Library → Shortcuts",
      body: "Tips and speed tricks: search, filter by contest, rate tips. Videos are the other Library item.",
      href: "/app/library?kind=tip",
      hrefAlt: { label: "Videos", href: "/app/library?kind=video" },
      group: "Library",
      navHighlight: { dropdown: "Library", href: "/app/library?kind=tip" },
    },
    {
      id: "tour",
      title: "Demo tour",
      where: "Account → Demo tour",
      body: "You are here — use this map anytime. Staff can switch to the instructor track.",
      href: "/app/tour",
      group: "Account",
      navHighlight: { dropdown: "Account", href: "/app/tour" },
    },
    {
      id: "flag",
      title: "Flag an issue",
      where: "Any page → Flag issue (footer / chrome)",
      body: "Report a broken problem, scoring glitch, or UI bug. Staff see it under Instructor → Issues. (Not a main-nav item — look for Flag issue on the page chrome.)",
      href: "/app",
      group: "Help",
    },
  ],
};

export const INSTRUCTOR_TOUR: TourTrack = {
  audience: "instructor",
  title: "Instructor demo",
  subtitle:
    "Classroom ops, content pipeline, mock readiness, and feedback — where to go for each job.",
  steps: [
    {
      id: "dash",
      title: "Class dashboard",
      where: "Nav → Dashboard",
      body: "Class accuracy, practice time, rankings, and configurable panels. Your coaching overview.",
      href: "/instructor",
      group: "Classroom",
      navHighlight: { href: "/instructor" },
    },
    {
      id: "tour-i",
      title: "Demo tour",
      where: "Nav → Demo tour",
      body: "This guided map — click a card and the matching nav item flashes so coaches know where to look.",
      href: "/instructor/tour",
      group: "Classroom",
      navHighlight: { href: "/instructor/tour" },
    },
    {
      id: "courses",
      title: "Class setup",
      where: "Classroom → Class setup",
      body: "Create classes, join codes, co-coaches, and which events you host.",
      href: "/instructor/courses",
      group: "Classroom",
      navHighlight: { dropdown: "Classroom", href: "/instructor/courses" },
    },
    {
      id: "students",
      title: "Students",
      where: "Classroom → Students",
      body: "Roster, session review, and password resets. Clicking Classroom opens this page.",
      href: "/instructor/students",
      group: "Classroom",
      navHighlight: { dropdown: "Classroom", href: "/instructor/students" },
    },
    {
      id: "analytics",
      title: "Season",
      where: "Classroom → Season",
      body: "Meet calendar and the varsity four for Saturday.",
      href: "/instructor/season",
      group: "Classroom",
      navHighlight: { dropdown: "Classroom", href: "/instructor/season" },
    },
    {
      id: "import",
      title: "Import packets",
      where: "Content → Import",
      body: "Upload a PDF or paste text. The importer finds questions, keys, and figures. Review drafts before publishing.",
      href: "/instructor/import",
      group: "Content",
      navHighlight: { dropdown: "Content", href: "/instructor/import" },
    },
    {
      id: "studio",
      title: "Content Studio",
      where: "Content → Content studio",
      body: "Search, edit, and publish problems. Fix answers, choices, difficulty tags, wiki notes, and images.",
      href: "/instructor/content",
      group: "Content",
      navHighlight: { dropdown: "Content", href: "/instructor/content" },
    },
    {
      id: "approvals",
      title: "Content approvals",
      where: "Content → Content approvals",
      body: "Review Grok shortcut drafts and student-submitted tips before they go live.",
      href: "/instructor/approvals",
      group: "Content",
      navHighlight: { dropdown: "Content", href: "/instructor/approvals" },
    },
    {
      id: "library-i",
      title: "Student library",
      where: "Student view → Library",
      body: "Tips and videos students use — review drafts under Content approvals; library lives on the student app.",
      href: "/app/library",
      group: "Content",
      navHighlight: { navId: "student-view-toggle" },
    },
    {
      id: "student-view",
      title: "Student view",
      where: "Nav → Student view",
      body: "Switch into the student app to demo mocks, train, and progress. Use Exit student view on the same control to leave.",
      href: "/app",
      group: "Demo",
      navHighlight: { navId: "student-view-toggle" },
    },
    {
      id: "mock-i",
      title: "Mock tests (student)",
      where: "Student view → Tests → Full mock",
      body: "Show full-length paper exams: preflight rules, dark testing room, official timing, easy→hard assembly.",
      href: "/app/practice-tests",
      group: "Demo",
      navHighlight: { navId: "student-view-toggle" },
    },
    {
      id: "issues",
      title: "Issues inbox",
      where: "Ops → Issues",
      body: "Student and staff feedback with screenshots. Resolve items so OPEN.md stays clean for the coding agent.",
      href: "/instructor/feedback",
      group: "Ops",
      navHighlight: { dropdown: "Ops", href: "/instructor/feedback" },
    },
    {
      id: "logs",
      title: "Logs",
      where: "Ops → Logs",
      body: "Usage events and a snapshot of feedback activity.",
      href: "/instructor/logs",
      group: "Ops",
      navHighlight: { dropdown: "Ops", href: "/instructor/logs" },
    },
    {
      id: "backups",
      title: "Backups",
      where: "Ops → Backups",
      body: "Export / restore dynamic data (problems, users, sessions) for classroom safety.",
      href: "/instructor/backups",
      group: "Ops",
      navHighlight: { dropdown: "Ops", href: "/instructor/backups" },
    },
  ],
};

export function getTourTrack(audience: TourAudience): TourTrack {
  return audience === "instructor" ? INSTRUCTOR_TOUR : STUDENT_TOUR;
}

export function tourGroups(track: TourTrack): string[] {
  const seen = new Set<string>();
  const order: string[] = [];
  for (const s of track.steps) {
    if (!seen.has(s.group)) {
      seen.add(s.group);
      order.push(s.group);
    }
  }
  return order;
}
