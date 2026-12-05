import { Outfit } from "next/font/google";
import { requireInstructor, isNewUser } from "@/lib/session";
import { getStaffNotifications } from "@/lib/notifications";
import { instructorNav } from "@/components/layout/Shell";
import { InstructorSideNav } from "@/components/layout/InstructorSideNav";
import "@/components/ui/page-hero.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export default async function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireInstructor();
  const [notifications, showDemoTour] = await Promise.all([
    getStaffNotifications(user, { items: false }),
    isNewUser(user.id),
  ]);
  const groups = instructorNav(notifications, { showDemoTour });

  return (
    <div className={`lab-shell ${outfit.className}`}>
      <InstructorSideNav groups={groups} role={user.role} />
      <main id="lab-main" className="lab-shell-main">
        {children}
      </main>
    </div>
  );
}
