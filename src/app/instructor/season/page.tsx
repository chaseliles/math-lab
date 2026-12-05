import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { coursesForInstructorWhere } from "@/lib/course-access";
import { CONTEST_LIST } from "@/lib/contests";
import { enabledContests, parseCourseSettings } from "@/lib/course-settings";
import { metasForHosted } from "@/lib/hosted-contests";
import { ensureVarsityTeam, scoreTeamLatestMocks } from "@/lib/teams";
import { ContentWell } from "@/components/ui/PageHero";
import { MeetStudioClient } from "../meets/MeetStudioClient";
import { TeamLineupForm } from "../teams/TeamLineupForm";

export default async function SeasonPage({
  searchParams,
}: {
  searchParams?: Promise<{ courseId?: string; contest?: string }>;
}) {
  const user = await requireInstructor();
  const sp = searchParams ? await searchParams : {};
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    include: {
      enrollments: {
        include: { user: { select: { id: true, name: true, username: true } } },
        orderBy: { user: { name: "asc" } },
      },
    },
    orderBy: { title: "asc" },
  });
  const course = courses.find((c) => c.id === sp.courseId) || courses[0];
  const hosted = course
    ? enabledContests(parseCourseSettings(course.settingsJson))
    : [];
  const hostedMetas = metasForHosted(hosted);
  const contest =
    hosted.find((id) => id === sp.contest) ||
    hosted[0] ||
    CONTEST_LIST[0]?.id ||
    "MATHEMATICS";

  const meets = courses.length
    ? await prisma.meetEvent.findMany({
        where: { courseId: { in: courses.map((c) => c.id) } },
        include: { course: { select: { title: true } } },
        orderBy: { meetAt: "asc" },
      })
    : [];

  let lineup = (
    <ContentWell>
      <h2 className="mb-3 text-sm font-semibold">Varsity lineup</h2>
      <p className="text-sm text-[color:var(--lab-dim)]">
        Create a class first, then set the four.
      </p>
    </ContentWell>
  );

  if (course) {
    const team = await ensureVarsityTeam(course.id, contest);
    const withMembers = await prisma.contestTeam.findUnique({
      where: { id: team.id },
      include: { members: true },
    });
    const scorecard = await scoreTeamLatestMocks(team.id);
    lineup = (
      <ContentWell className="space-y-4">
        <h2 className="text-sm font-semibold">Varsity lineup</h2>
        <p className="text-sm text-[color:var(--lab-dim)]">
          Slots 1–4 are starters (team score). 5+ are alternates. Totals use
          each starter’s best submitted mock.
        </p>
        <TeamLineupForm
          courses={courses.map((c) => ({ id: c.id, title: c.title }))}
          courseId={course.id}
          contest={contest}
          hosted={hostedMetas}
          students={course.enrollments.map((e) => e.user)}
          selectedIds={(withMembers?.members || [])
            .sort((a, b) => a.slot - b.slot)
            .map((m) => m.userId)}
          scorecard={scorecard}
        />
      </ContentWell>
    );
  }

  return (
    <MeetStudioClient
      courses={courses.map((c) => ({ id: c.id, title: c.title }))}
      meets={meets.map((m) => ({
        id: m.id,
        title: m.title,
        level: m.level,
        meetAt: m.meetAt.toISOString(),
        notes: m.notes,
        courseTitle: m.course.title,
      }))}
      below={lineup}
    />
  );
}
