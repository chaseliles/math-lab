import { enabledContests, getContestTheme } from "@/lib/course-settings";
import { getStudentCourseContext } from "@/lib/course-context";
import { requireUser } from "@/lib/session";
import { ContestSignupClient } from "./ContestSignupClient";

export default async function ContestsPage() {
  const user = await requireUser();
  const { settings, courseTitle, courseId, signups } =
    await getStudentCourseContext(user.id);
  const active = enabledContests(settings);
  const themes = Object.fromEntries(
    active.map((id) => {
      const theme = getContestTheme(settings, id);
      return [id, { gradient: theme.gradient, soft: theme.soft }];
    })
  );

  return (
    <ContestSignupClient
      courseId={courseId}
      courseTitle={courseTitle}
      courseEnabled={active}
      initialSignups={signups}
      themes={themes}
    />
  );
}
