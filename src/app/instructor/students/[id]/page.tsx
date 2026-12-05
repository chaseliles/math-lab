import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { PageHero, PageShell } from "@/components/ui/PageHero";
import { ConfigurableStudentDashboard } from "@/components/dashboard/ConfigurableStudentDashboard";
import { buildStudentPerformance } from "@/lib/student-performance";
import { recommendPractice } from "@/lib/practice-recommend";
import { CONTESTS } from "@/lib/contests";
import { getUserDashboardLayout } from "@/lib/user-prefs";
import { requireInstructor } from "@/lib/session";
import { assertCanViewStudentStaff } from "@/lib/course-access";
import { StudentStaffActions } from "./StudentStaffActions";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const instructor = await requireInstructor();
  const { id } = await params;
  const student = await prisma.user.findFirst({
    where: { id, role: "STUDENT" },
  });
  if (!student) notFound();

  try {
    await assertCanViewStudentStaff(instructor.id, instructor.role, id);
  } catch {
    notFound();
  }

  const [performance, layout] = await Promise.all([
    buildStudentPerformance(id),
    getUserDashboardLayout(instructor.id, "student_progress"),
  ]);
  const focus = await recommendPractice(id, { perf: performance });

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Classroom"
        title={student.name || "Student"}
        titleAccent="Profile"
        description={
          <>
            <Link
              href="/instructor/students"
              className="font-medium text-[color:var(--lab-dim)] underline-offset-2 hover:text-white hover:underline"
            >
              ← Students
            </Link>
            <span className="mt-1 block text-[color:var(--lab-faint)]">{student.username}</span>
            <span className="mt-2 block text-sm text-[color:var(--lab-dim)]">
              Suggested:{" "}
              <strong className="text-[color:var(--lab-ink)]">
                {focus.mode} · {CONTESTS[focus.contest]?.name}
              </strong>{" "}
              · {focus.problemCount}Q
              {focus.topics.length ? ` · ${focus.topics.join(", ")}` : ""}
            </span>
          </>
        }
        stats={[
          { label: "XP", value: student.xp, tone: "text-indigo-300" },
          {
            label: "level",
            value: performance.overall.level,
            tone: "text-teal-300",
          },
          {
            label: "accuracy",
            value: performance.overall.answers
              ? `${performance.overall.accuracy}%`
              : "—",
            tone: "text-emerald-300",
          },
          {
            label: "correct",
            value: student.totalCorrect,
            tone: "text-sky-300",
          },
        ]}
      />

      <StudentStaffActions
        student={{
          id: student.id,
          name: student.name,
          username: student.username,
        }}
      />

      <Card className="border-[rgba(77,138,255,0.28)] bg-[rgba(77,138,255,0.12)] p-4 text-sm text-[color:var(--lab-dim)]">
        <p className="font-semibold text-[#c5d4ff]">Focus plan (read-only)</p>
        <p className="mt-1">{focus.rationale}</p>
      </Card>

      <ConfigurableStudentDashboard
        performance={performance}
        focus={focus}
        readOnly
        studentId={id}
        initialLayout={layout}
      />
    </PageShell>
  );
}
