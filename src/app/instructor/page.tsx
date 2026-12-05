import { isNewUser, requireInstructor } from "@/lib/session";
import { InstructorClassHome } from "@/components/dashboard/InstructorClassHome";
import {
  buildClassPerformance,
  formatPracticeTime,
} from "@/lib/class-performance";
import { instructorHostedMetas } from "@/lib/hosted-contests";

export default async function InstructorDashboard() {
  const user = await requireInstructor();
  const hosted = await instructorHostedMetas(user);
  const [data, showTour] = await Promise.all([
    buildClassPerformance({
      ...(user.role === "ADMIN" ? {} : { courseOwnerId: user.id }),
      contests: hosted.map((c) => c.id),
    }),
    isNewUser(user.id),
  ]);

  const { summary } = data;

  return (
    <InstructorClassHome
      data={data}
      hosted={hosted}
      showTour={showTour}
      stats={[
        { label: "students", value: String(summary.studentCount) },
        { label: "active 7d", value: String(summary.activeLast7d) },
        {
          label: "accuracy",
          value: summary.totalAnswers ? `${summary.classAccuracy}%` : "—",
        },
        {
          label: "practice",
          value: formatPracticeTime(summary.totalPracticeSec),
        },
        { label: "sessions", value: String(summary.totalSessions) },
      ]}
    />
  );
}
