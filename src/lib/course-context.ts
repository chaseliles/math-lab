import type { ContestType } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  defaultCourseSettings,
  enabledContests,
  parseCourseSettings,
  type CourseSettings,
} from "@/lib/course-settings";
import {
  effectiveSignups,
  parseContestSignups,
} from "@/lib/student-contests";

/** Most recent enrollment’s course settings (or defaults if none). */
export async function getStudentCourseContext(userId: string): Promise<{
  settings: CourseSettings;
  courseTitle: string | null;
  courseId: string | null;
  signups: ContestType[];
}> {
  const enr = await prisma.enrollment.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      course: { select: { id: true, title: true, settingsJson: true } },
    },
  });
  if (!enr?.course) {
    return {
      settings: defaultCourseSettings(),
      courseTitle: null,
      courseId: null,
      signups: [],
    };
  }
  const settings = parseCourseSettings(enr.course.settingsJson);
  const hosted = enabledContests(settings);
  return {
    settings,
    courseTitle: enr.course.title,
    courseId: enr.course.id,
    signups: effectiveSignups(
      hosted,
      parseContestSignups(enr.contestSignupsJson)
    ),
  };
}
