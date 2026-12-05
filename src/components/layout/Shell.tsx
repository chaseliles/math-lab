import type { ContestType } from "@prisma/client";
import Link from "next/link";
import { Outfit } from "next/font/google";
import { auth } from "@/lib/auth";
import { signOutAction } from "@/lib/auth-actions";
import { CONTEST_LIST, CONTESTS, contestPath } from "@/lib/contests";
import { PACKS } from "@/lib/contest-packs";

const landSans = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});
import { roleHome } from "@/lib/rbac";
import {
  EMPTY_NOTIFICATIONS,
  getStaffNotifications,
  type StaffNotifications,
} from "@/lib/notifications";
import { NavMenu, type NavGroup, type NavItem } from "./NavMenu";
import { NotificationBell } from "./NotificationBell";

const TRAIN_BLURB: Record<ContestType, string> = Object.fromEntries(
  CONTEST_LIST.map((c) => [c.id, PACKS[c.id]?.blurb || `${c.shortName} — learn and drill`])
) as Record<ContestType, string>;

export async function PublicShell({ children }: { children: React.ReactNode }) {
  const session = await auth();
  return (
    <div className={`land ${landSans.className}`}>
      <header>
        <div className="land-nav">
          <Link href="/" className="land-brand">
            <span className="land-sigma">Σ</span>
            Math Lab
          </Link>
          <nav className="land-nav-actions">
            {session?.user ? (
              <>
                <Link href={roleHome(session.user.role)} className="land-cta">
                  Open app
                </Link>
                <form action={signOutAction}>
                  <button type="submit" className="land-link">
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <Link href="/login" className="land-cta">
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

export function instructorNav(
  n: StaffNotifications,
  opts?: { showDemoTour?: boolean }
): NavGroup[] {
  const groups: NavGroup[] = [
    { type: "link", href: "/instructor", label: "Dashboard" },
  ];
  if (opts?.showDemoTour) {
    groups.push({
      type: "link",
      href: "/instructor/tour",
      label: "Demo tour",
      celebrate: true,
    });
  }
  groups.push(
    {
      type: "dropdown",
      label: "Classroom",
      href: "/instructor/students",
      items: [
        {
          href: "/instructor/students",
          label: "Students",
          description: "Search roster, review sessions, fix grades",
        },
        {
          href: "/instructor/assign",
          label: "Assign",
          description: "Mocks and drills for the roster",
        },
        {
          href: "/instructor/season",
          label: "Season",
          description: "Meet calendar and varsity lineups",
        },
        {
          href: "/instructor/courses",
          label: "Class setup",
          description: "Join code, hosted events, co-coaches",
        },
      ],
    },
    {
      type: "dropdown",
      label: "Content",
      href: "/instructor/content",
      badge: n.pendingApprovals,
      items: [
        {
          href: "/instructor/content",
          label: "Content studio",
          description: "Search, edit, publish problems",
        },
        {
          href: "/instructor/approvals",
          label: "Content approvals",
          description: "Shortcuts, generated drafts, flagged stems",
          badge: n.pendingApprovals,
        },
        {
          href: "/instructor/import",
          label: "Import",
          description: "PDF packets (runs in background)",
        },
      ],
    },
    {
      type: "dropdown",
      label: "Ops",
      badge: n.openFeedback,
      items: [
        {
          href: "/instructor/feedback",
          label: "Issues",
          description: "Student & staff problem reports",
          badge: n.openFeedback,
        },
        {
          href: "/instructor/logs",
          label: "Logs",
          description: "Usage events and feedback snapshot",
        },
        {
          href: "/instructor/backups",
          label: "Backups",
          description: "Export / restore dynamic data",
        },
      ],
    }
  );
  return groups;
}

function adminNav(): NavGroup[] {
  return [
    { type: "link", href: "/admin", label: "Overview" },
    {
      type: "dropdown",
      label: "People",
      items: [
        {
          href: "/admin/users",
          label: "Users",
          description: "Accounts, roles, passwords",
        },
        {
          href: "/admin/courses",
          label: "Courses",
          description: "School course directory",
        },
      ],
    },
    {
      type: "dropdown",
      label: "Insights",
      items: [
        {
          href: "/admin/stats",
          label: "Statistics",
          description: "Practice & engagement",
        },
      ],
    },
    {
      type: "dropdown",
      label: "Ops",
      items: [
        {
          href: "/admin/system",
          label: "System",
          description: "Config and health",
        },
        {
          href: "/admin/backups",
          label: "Backups",
          description: "Data snapshots",
        },
        {
          href: "/admin/audit",
          label: "Audit",
          description: "Admin action log",
        },
        {
          href: "/admin/content",
          label: "Content",
          description: "Bank moderation",
        },
      ],
    },
  ];
}

function studentNav(opts?: {
  showDemoTour?: boolean;
  classworkOpen?: number;
  contests?: ContestType[];
  hosted?: ContestType[];
}): NavGroup[] {
  const classworkOpen = opts?.classworkOpen ?? 0;
  const hosted = opts?.hosted?.length ? opts.hosted : [];
  const contests = opts?.contests?.length
    ? opts.contests
    : hosted;

  const trainItems: NavItem[] = [
    ...(hosted.length > 1
      ? [
          {
            href: "/app/contests",
            label: "My events",
            description: "Pick which hosted events you compete in",
          } satisfies NavItem,
        ]
      : []),
    ...contests.map((id) => ({
      href: `/app/train/${contestPath(id)}`,
      label: CONTESTS[id].name,
      description: TRAIN_BLURB[id],
    })),
  ];

  const groups: NavGroup[] = [
    { type: "link", href: "/app", label: "Home" },
    ...(trainItems.length
      ? [
          {
            type: "dropdown" as const,
            label: "Train",
            items: trainItems,
          },
        ]
      : []),
    {
      type: "dropdown",
      label: "Tests",
      badge: classworkOpen || undefined,
      items: [
        {
          href: "/app/practice-tests",
          label: "Full mock",
          description: "Timed paper-style exam",
        },
        {
          href: "/app/classwork",
          label: "Classwork",
          description: "Coach-assigned mocks and drills",
          badge: classworkOpen || undefined,
        },
      ],
    },
    {
      type: "dropdown",
      label: "Library",
      items: [
        {
          href: "/app/library?kind=tip",
          label: "Shortcuts",
          description: "Tips and speed tricks",
        },
        {
          href: "/app/library?kind=video",
          label: "Videos",
          description: "Watch YouTube or Vimeo in-page",
        },
      ],
    },
    {
      type: "dropdown",
      label: "Account",
      items: [
        {
          href: "/app/account",
          label: "Settings",
          description: "Name, password, join code, events",
        },
        {
          href: "/app/tour",
          label: "Demo tour",
          description: "Guided map of the app",
        },
      ],
    },
  ];
  if (opts?.showDemoTour) {
    groups.splice(1, 0, {
      type: "link",
      href: "/app/tour",
      label: "Demo tour",
      celebrate: true,
    });
  }
  return groups;
}

export async function AppNav({
  role,
  /** Which menu tree to show (admin may open instructor area with instructor nav + badges) */
  section,
  userId,
}: {
  role: string;
  section?: "student" | "instructor" | "admin";
  /** Used to decide new-user onboarding (demo tour) */
  userId?: string;
}) {
  const staff = role === "INSTRUCTOR" || role === "ADMIN";
  const notifications = staff
    ? await getStaffNotifications(
        userId ? { id: userId, role } : undefined
      )
    : EMPTY_NOTIFICATIONS;

  const mode =
    section ||
    (role === "ADMIN"
      ? "admin"
      : role === "INSTRUCTOR"
        ? "instructor"
        : "student");

  let showDemoTour = false;
  let classworkOpen = 0;
  let studentContests: ContestType[] = [];
  let studentHosted: ContestType[] = [];
  if (userId) {
    const { isNewUser } = await import("@/lib/session");
    showDemoTour = await isNewUser(userId);
    if (mode === "student") {
      const { getStudentNavContext } = await import("@/lib/student-nav");
      const nav = await getStudentNavContext(userId);
      classworkOpen = nav.classworkOpen;
      studentContests = nav.contests;
      studentHosted = nav.hosted;
    }
  }

  const groups =
    mode === "admin"
      ? adminNav()
      : mode === "instructor"
        ? instructorNav(notifications, { showDemoTour })
        : studentNav({
            showDemoTour,
            hosted: studentHosted,
            classworkOpen,
            contests: studentContests,
          });

  const brandHref =
    mode === "admin" ? "/admin" : mode === "instructor" ? "/instructor" : "/app";

  const roleBadge =
    role === "ADMIN"
      ? { label: "Admin", className: "text-violet-300 border-violet-400/25 bg-violet-500/10" }
      : role === "INSTRUCTOR"
        ? { label: "Instructor", className: "text-teal-300 border-teal-400/25 bg-teal-500/10" }
        : { label: "Student", className: "text-cyan-300 border-cyan-400/25 bg-cyan-500/10" };

  /** Staff browsing /app — orange bar + “exit” pulse so they leave student view */
  const studentPreview = staff && mode === "student";

  return (
    <header
      className={
        studentPreview ? "app-nav-bar app-nav-bar--student-preview" : "app-nav-bar"
      }
    >
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={brandHref}
            className="btn-live flex shrink-0 items-center gap-2.5 font-bold tracking-tight"
          >
            <span
              className={
                studentPreview
                  ? "flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff5e62] to-[#ff9966] text-xs text-white shadow-md shadow-orange-500/40 ring-1 ring-white/25"
                  : "flex h-8 w-8 items-center justify-center rounded-lg bg-white text-xs text-[#0a0a0c]"
              }
            >
              Σ
            </span>
            <span className="hidden text-white sm:inline">
              <span
                className={
                  studentPreview
                    ? "bg-gradient-to-r from-orange-200 via-amber-100 to-rose-100 bg-clip-text text-transparent"
                    : "text-white"
                }
              >
                Math Lab
              </span>
            </span>
          </Link>
          <span
            className={`hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] sm:inline-flex ${
              studentPreview
                ? "border-orange-300/40 bg-orange-500/20 text-orange-100"
                : roleBadge.className
            }`}
          >
            <span className="h-1 w-1 rounded-full bg-current opacity-80" />
            {studentPreview ? "Student view" : roleBadge.label}
          </span>
        </div>

        <NavMenu groups={groups} variant="dark">
          {staff && <NotificationBell initial={notifications} />}
          {/* Toggle: enter student view from staff, leave it with the same control */}
          {staff && mode === "student" ? (
            <Link
              href="/instructor"
              data-nav-id="student-view-toggle"
              className="app-nav-exit-student-view"
              title="Leave student view — return to instructor tools"
            >
              <span className="app-nav-exit-student-view-label">
                Exit student view
              </span>
            </Link>
          ) : staff && mode !== "student" ? (
            <Link
              href="/app"
              data-nav-id="student-view-toggle"
              className="btn-live app-nav-item border-rose-400/35 bg-gradient-to-r from-rose-500/20 to-orange-400/15 text-rose-100 hover:border-rose-300/50 hover:from-rose-500/30 hover:to-orange-400/25 hover:text-white"
              title="Preview the student app"
            >
              Student view
            </Link>
          ) : null}
          {role === "ADMIN" && mode !== "admin" ? (
            <Link
              href="/admin"
              className="btn-live app-nav-item border-violet-400/35 bg-violet-500/15 text-violet-100 hover:border-violet-300/50 hover:bg-violet-500/25"
            >
              Admin
            </Link>
          ) : null}
          {role === "ADMIN" && mode === "admin" ? (
            <Link
              href="/instructor"
              className="btn-live app-nav-item border-white/15 bg-white/10 text-white hover:bg-white/15"
            >
              Instructor
            </Link>
          ) : null}
          <form action={signOutAction}>
            <button type="submit" className="btn-live app-nav-item">
              Sign out
            </button>
          </form>
        </NavMenu>
      </div>
    </header>
  );
}
