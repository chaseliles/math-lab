import { requireInstructor } from "@/lib/session";
import {
  buildClassPerformance,
} from "@/lib/class-performance";
import { StudentsStudioClient } from "./StudentsStudioClient";
import { prisma } from "@/lib/db";
import { coursesForInstructorWhere } from "@/lib/course-access";

export default async function StudentsPage() {
  const user = await requireInstructor();
  const data = await buildClassPerformance({
    ...(user.role === "ADMIN" ? {} : { courseOwnerId: user.id }),
    heatmap: false,
  });
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });

  return (
    <StudentsStudioClient
      courses={courses}
      students={data.students.map((s) => ({
        id: s.id,
        name: s.name,
        username: s.username,
        xp: s.xp,
        level: s.level,
        courses: s.courses,
        answers: s.answers,
        correct: s.correct,
        accuracy: s.accuracy,
        sessions: s.sessions,
        practiceSec: s.practiceSec,
        lastActiveAt: s.lastActiveAt,
        readinessScore: s.readinessScore,
        contests: s.contests.map((c) => ({
          contest: c.contest,
          attempts: c.attempts,
          accuracy: c.accuracy,
        })),
        signedContests: s.signedContests,
      }))}
      summary={{
        studentCount: data.summary.studentCount,
        activeLast7d: data.summary.activeLast7d,
        totalSessions: data.summary.totalSessions,
        classAccuracy: data.summary.classAccuracy,
        totalAnswers: data.summary.totalAnswers,
      }}
    />
  );
}
