import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import { createCourse } from "@/lib/instructor-actions";
import { joinAsCoach } from "@/lib/season-actions";
import { coursesForInstructorWhere } from "@/lib/course-access";
import { CourseConfigClient } from "./CourseConfigClient";

export default async function CoursesPage() {
  const user = await requireInstructor();
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    include: {
      _count: { select: { enrollments: true } },
      owner: { select: { id: true, name: true, username: true } },
      instructors: {
        include: {
          user: { select: { id: true, name: true, username: true, role: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title="Class"
        titleAccent="setup"
        description="One student join code per class. Pick the events you host — everything else in the product follows that list."
        stats={[
          {
            label: "courses",
            value: courses.length,
            tone: "text-indigo-300",
          },
        ]}
      />

      <div className="studio-well">
        <h2 className="font-bold text-slate-900">Create course</h2>
        <p className="mt-1 text-sm text-slate-600">
          New classes start hosting Number Sense, Calculator, and Mathematics.
          Open <strong>Configure</strong> anytime to add or drop events. Students
          still join with one code.
        </p>
        <form action={createCourse} className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            name="title"
            required
            placeholder="Course title (e.g. Math Team — Period 3)"
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            name="description"
            placeholder="Description"
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <button
            type="submit"
            className="lab-pill lab-pill-solid sm:col-span-2 sm:w-fit"
          >
            Create
          </button>
        </form>
      </div>

      <div className="studio-well">
        <h2 className="font-bold text-slate-900">Join as co-coach</h2>
        <p className="mt-1 text-sm text-slate-600">
          Another instructor generates a coach invite under Class setup →
          Configure. Paste it here.
        </p>
        <form action={joinAsCoach} className="mt-3 flex flex-wrap gap-2">
          <input
            name="coachInviteCode"
            placeholder="C-XXXXXX"
            className="rounded-xl border border-slate-300 px-3 py-2 uppercase"
          />
          <button className="lab-pill lab-pill-solid">
            Join course
          </button>
        </form>
      </div>

      <ContentWell className="space-y-3">
        {courses.map((c) => {
          const coaches = c.instructors.map((row) => ({
            id: row.user.id,
            name: row.user.name,
            username: row.user.username,
            staffRole: row.role,
            isOwner: row.user.id === c.ownerId || row.role === "OWNER",
          }));
          // Ensure owner appears even if staff row missing (legacy)
          if (!coaches.some((x) => x.id === c.owner.id)) {
            coaches.unshift({
              id: c.owner.id,
              name: c.owner.name,
              username: c.owner.username,
              staffRole: "OWNER",
              isOwner: true,
            });
          }
          return (
            <CourseConfigClient
              key={c.id}
              course={{
                id: c.id,
                title: c.title,
                description: c.description,
                joinCode: c.joinCode,
                coachInviteCode: c.coachInviteCode,
                settingsJson: c.settingsJson,
                enrollmentCount: c._count.enrollments,
                ownerName: c.owner.name,
                ownerId: c.ownerId,
                coaches,
              }}
            />
          );
        })}
        {!courses.length && (
          <p className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-[color:var(--lab-dim)]">
            No courses yet — create one above, or ask a co-coach to add your
            username on their course.
          </p>
        )}
      </ContentWell>
    </PageShell>
  );
}
