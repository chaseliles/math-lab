/**
 * Problem banks are per course. Coaches import packets they obtained
 * themselves. Students only see published items from courses they joined.
 * There is no site-wide question bank to distribute.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assertCanManageCourse,
  listAccessibleCourseIds,
  type StaffUser,
} from "@/lib/course-access";

const NONE: Prisma.ProblemBankItemWhereInput = {
  id: { in: [] },
};

export async function instructorProblemWhere(
  user: StaffUser
): Promise<Prisma.ProblemBankItemWhereInput> {
  const ids = await listAccessibleCourseIds(user);
  if (ids === "all") return {};
  if (!ids.length) return NONE;
  return { courseId: { in: ids } };
}

export async function studentCourseIds(userId: string): Promise<string[]> {
  const rows = await prisma.enrollment.findMany({
    where: { userId },
    select: { courseId: true },
  });
  return [...new Set(rows.map((r) => r.courseId))];
}

export async function studentCourseProblemWhere(
  userId: string
): Promise<Prisma.ProblemBankItemWhereInput> {
  const ids = await studentCourseIds(userId);
  if (!ids.length) return NONE;
  return { courseId: { in: ids } };
}

export async function studentPublishedProblemWhere(
  userId: string
): Promise<Prisma.ProblemBankItemWhereInput> {
  return {
    ...(await studentCourseProblemWhere(userId)),
    status: "PUBLISHED",
  };
}

export async function assertCanManageProblem(user: StaffUser, problemId: string) {
  const p = await prisma.problemBankItem.findUnique({
    where: { id: problemId },
    select: { id: true, courseId: true },
  });
  if (!p) {
    const err = new Error("Problem not found");
    (err as Error & { status?: number }).status = 404;
    throw err;
  }
  await assertCanManageCourse(user, p.courseId);
  return p;
}

export async function requireInstructorCourseId(
  user: StaffUser,
  courseId: string | null | undefined
): Promise<string> {
  const id = String(courseId || "").trim();
  if (!id) {
    const ids = await listAccessibleCourseIds(user);
    if (ids === "all") {
      const first = await prisma.course.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (!first) throw new Error("Create a course before adding problems");
      return first.id;
    }
    if (ids.length === 1) return ids[0];
    if (!ids.length) throw new Error("Create a course before adding problems");
    throw new Error("Pick a course for this import");
  }
  await assertCanManageCourse(user, id);
  return id;
}
