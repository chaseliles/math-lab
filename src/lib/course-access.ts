/**
 * Multi-instructor course access.
 * Staff = primary owner (Course.ownerId) OR CourseInstructor membership.
 * Admins see everything.
 */
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/db";

export type StaffUser = {
  id: string;
  role: Role | string;
};

/** Prisma where for courses this instructor can manage. */
export function coursesForInstructorWhere(
  user: StaffUser
): Prisma.CourseWhereInput {
  if (user.role === "ADMIN") return {};
  return {
    OR: [
      { ownerId: user.id },
      { instructors: { some: { userId: user.id } } },
    ],
  };
}

/** Course filter for "students enrolled in my courses". */
export function enrollmentCourseAccessWhere(
  user: StaffUser
): Prisma.CourseWhereInput {
  return coursesForInstructorWhere(user);
}

export async function listAccessibleCourseIds(
  user: StaffUser
): Promise<string[] | "all"> {
  if (user.role === "ADMIN") return "all";
  const rows = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

export async function canManageCourse(
  user: StaffUser,
  courseId: string
): Promise<boolean> {
  if (user.role === "ADMIN") return true;
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      OR: [
        { ownerId: user.id },
        { instructors: { some: { userId: user.id } } },
      ],
    },
    select: { id: true },
  });
  return !!course;
}

export async function assertCanManageCourse(
  user: StaffUser,
  courseId: string
) {
  const ok = await canManageCourse(user, courseId);
  if (!ok) {
    const err = new Error("You do not have access to this course");
    (err as Error & { status?: number }).status = 403;
    throw err;
  }
}

/** Ensure instructor may view/grade a student (enrolled in an accessible course). */
export async function assertCanViewStudentStaff(
  instructorId: string,
  role: Role | string,
  studentId: string
) {
  if (role === "ADMIN") return;
  const enrolled = await prisma.enrollment.findFirst({
    where: {
      userId: studentId,
      course: {
        OR: [
          { ownerId: instructorId },
          { instructors: { some: { userId: instructorId } } },
        ],
      },
    },
    select: { id: true },
  });
  if (!enrolled) {
    throw new Error("You do not have access to this student");
  }
}
