"use client";

import { Outfit } from "next/font/google";
import { LabDashboard } from "@/app/instructor/lab/LabDashboard";
import type { ClassPerformance } from "@/lib/class-performance";
import type { ContestMeta } from "@/lib/contests";
import "@/app/instructor/lab/lab.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export function InstructorClassHome({
  data,
  hosted,
  showTour,
  stats,
}: {
  data: ClassPerformance;
  hosted: ContestMeta[];
  showTour: boolean;
  stats: { label: string; value: string }[];
}) {
  return (
    <div className={`lab-breakout ${outfit.className}`}>
      <LabDashboard
        data={data}
        hosted={hosted}
        stats={stats}
        showTour={showTour}
      />
    </div>
  );
}
