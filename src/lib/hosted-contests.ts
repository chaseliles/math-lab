import type { ContestType } from "@prisma/client";
import {
  coursesForInstructorWhere,
  type StaffUser,
} from "@/lib/course-access";
import { CONTEST_LIST, type ContestMeta } from "@/lib/contests";
import { enabledContests, parseCourseSettings } from "@/lib/course-settings";
import { prisma } from "@/lib/db";

/** Catalog order, only ids the coach actually hosts. */
export function metasForHosted(ids: ContestType[]): ContestMeta[] {
  const allow = new Set(ids);
  return CONTEST_LIST.filter((c) => allow.has(c.id));
}

/** Union of enabled contests across courses this staff member can manage. */
export async function instructorHostedContests(
  user: StaffUser
): Promise<ContestType[]> {
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    select: { settingsJson: true },
  });
  const allow = new Set<ContestType>();
  for (const course of courses) {
    for (const id of enabledContests(parseCourseSettings(course.settingsJson))) {
      allow.add(id);
    }
  }
  const hosted = CONTEST_LIST.map((c) => c.id).filter((id) => allow.has(id));
  if (!hosted.length && user.role === "ADMIN") {
    return CONTEST_LIST.map((c) => c.id);
  }
  return hosted;
}

export async function instructorHostedMetas(
  user: StaffUser
): Promise<ContestMeta[]> {
  return metasForHosted(await instructorHostedContests(user));
}
