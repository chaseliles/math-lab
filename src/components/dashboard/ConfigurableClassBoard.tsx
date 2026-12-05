"use client";

import { DashCard } from "@/components/ui/Card";
import { ClassBoardProvider } from "@/components/dashboard/ClassBoardProvider";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  ClassContestFilterBar,
  ClassEffortScatterPanel,
  ClassRankingPanel,
  ClassStudentInspectorPanel,
  ClassTopicHeatmapPanel,
  ClassWeakSpotsPanel,
} from "@/components/dashboard/panels/class-panels";
import type { ClassPerformance } from "@/lib/class-performance";
import type { DashboardLayout } from "@/lib/dashboard/layout";

export function ConfigurableClassBoard({
  data,
  initialLayout,
}: {
  data: ClassPerformance;
  initialLayout: DashboardLayout;
}) {
  if (!data.students.length) {
    return (
      <DashCard className="dash-card--empty">
        No students registered yet. Share a course join code so athletes can
        enroll and practice.
      </DashCard>
    );
  }

  return (
    <ClassBoardProvider data={data}>
      <DashboardShell
        surface="instructor_class"
        initialLayout={initialLayout}
        toolbar={<ClassContestFilterBar compact />}
        renderPanel={(id) => {
          switch (id) {
            case "class_topic_heatmap":
              return <ClassTopicHeatmapPanel />;
            case "class_effort_scatter":
              return <ClassEffortScatterPanel />;
            case "class_weak_spots":
              return <ClassWeakSpotsPanel />;
            case "class_student_inspector":
              return <ClassStudentInspectorPanel />;
            case "class_ranking":
              return <ClassRankingPanel />;
            default:
              return null;
          }
        }}
      />
    </ClassBoardProvider>
  );
}
