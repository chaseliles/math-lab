"use client";

import {
  StudentHomeTabs,
  type HomeAssignment,
  type HomeMeet,
  type StudentHomeTab,
} from "@/components/dashboard/StudentHomeTabs";
import type { DashboardLayout } from "@/lib/dashboard/layout";
import type { StudentPanelProps } from "@/components/dashboard/panels/student-panels";

export function ConfigurableStudentDashboard({
  performance,
  focus,
  readOnly = false,
  studentId,
  assignments,
  nextMeet,
  initialTab,
}: StudentPanelProps & {
  initialLayout?: DashboardLayout;
  assignments?: HomeAssignment[];
  nextMeet?: HomeMeet | null;
  initialTab?: StudentHomeTab;
}) {
  return (
    <StudentHomeTabs
      performance={performance}
      focus={focus}
      readOnly={readOnly}
      studentId={studentId}
      assignments={assignments}
      nextMeet={nextMeet}
      initialTab={initialTab}
    />
  );
}
