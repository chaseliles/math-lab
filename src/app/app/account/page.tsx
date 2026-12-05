import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import {
  changeOwnPassword,
  joinCourseWithCode,
  updateOwnProfile,
} from "@/lib/account-actions";
import { getStudentCourseContext } from "@/lib/course-context";
import { enabledContests, getContestTheme } from "@/lib/course-settings";
import { ContestSignupCards } from "@/components/contest/ContestSignupCards";

export default async function AccountPage() {
  const user = await requireUser();
  const [row, ctx] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      include: {
        enrollments: {
          include: { course: { select: { title: true, joinCode: true } } },
        },
      },
    }),
    getStudentCourseContext(user.id),
  ]);
  const offered = enabledContests(ctx.settings);
  const themes = Object.fromEntries(
    offered.map((id) => {
      const theme = getContestTheme(ctx.settings, id);
      return [id, { gradient: theme.gradient, soft: theme.soft }];
    })
  );

  return (
    <PageShell>
      <PageHero
        accent="student"
        badge="Account"
        title={row?.name || "Your"}
        titleAccent="settings"
        description="Name, password, course join code, and which contests you compete in."
      />
      <ContentWell className="grid gap-4 md:grid-cols-2">
        <form
          action={updateOwnProfile}
          className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4"
        >
          <h2 className="font-bold">Profile</h2>
          <label className="block text-sm">
            Name
            <input
              name="name"
              defaultValue={row?.name || ""}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            />
          </label>
          <p className="text-sm text-slate-500">
            Username: <span className="font-medium text-slate-700">{row?.username}</span>
          </p>
          <button className="lab-pill lab-pill-solid">
            Save name
          </button>
        </form>

        <form
          action={changeOwnPassword}
          className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4"
        >
          <h2 className="font-bold">Password</h2>
          <input
            type="password"
            name="currentPassword"
            placeholder="Current"
            className="w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
          />
          <input
            type="password"
            name="newPassword"
            placeholder="New (6+ characters)"
            className="w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
          />
          <input
            type="password"
            name="confirmPassword"
            placeholder="Confirm new"
            className="w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
          />
          <button className="lab-pill lab-pill-solid">
            Update password
          </button>
        </form>

        <section className="space-y-3 md:col-span-2">
          <div>
            <h2 className="font-bold text-slate-900">Your events</h2>
            <p className="mt-1 text-sm text-slate-500">
              Same cards as Contests. Change what you compete in any time.
            </p>
          </div>
          <ContestSignupCards
            courseId={ctx.courseId}
            courseEnabled={offered}
            initialSignups={ctx.signups}
            themes={themes}
            showTrain
          />
        </section>

        <form
          action={joinCourseWithCode}
          className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4 md:col-span-2"
        >
          <h2 className="font-bold">Courses</h2>
          <ul className="text-sm text-slate-700">
            {row?.enrollments.map((e) => (
              <li key={e.id}>{e.course.title}</li>
            ))}
            {!row?.enrollments.length ? (
              <li className="text-slate-500">Not enrolled yet.</li>
            ) : null}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input
              name="joinCode"
              placeholder="Join code"
              className="rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 uppercase text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
            />
            <button className="lab-pill lab-pill-ghost">
              Join course
            </button>
          </div>
        </form>
      </ContentWell>
    </PageShell>
  );
}
