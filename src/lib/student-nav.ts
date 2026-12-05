import type { ContestType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getStudentCourseContext } from "@/lib/course-context";
import { enabledContests } from "@/lib/course-settings";

/** Open coach assignments (published, not yet submitted by this student). */
export async function getOpenAssignmentCount(userId: string): Promise<number> {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId },
    select: { courseId: true },
  });
  const courseIds = enrollments.map((e) => e.courseId);
  if (!courseIds.length) return 0;
  return prisma.assignment.count({
    where: {
      courseId: { in: courseIds },
      publishState: "PUBLISHED",
      sessions: { none: { userId, status: "SUBMITTED" } },
    },
  });
}

export type StudentNavContext = {
  classworkOpen: number;
  contests: ContestType[];
  hosted: ContestType[];
  signups: ContestType[];
};

/** Counts + hosted events for the student topic menu. */
export async function getStudentNavContext(
  userId: string
): Promise<StudentNavContext> {
  const [classworkOpen, ctx] = await Promise.all([
    getOpenAssignmentCount(userId),
    getStudentCourseContext(userId),
  ]);
  const hosted = enabledContests(ctx.settings);
  return {
    classworkOpen,
    hosted,
    contests: ctx.signups,
    signups: ctx.signups,
  };
}
