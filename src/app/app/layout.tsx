import { Outfit } from "next/font/google";
import { AppNav } from "@/components/layout/Shell";
import { requireUser } from "@/lib/session";
import "@/components/ui/page-hero.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return (
    <div className={`app-page-bg ${outfit.className}`}>
      <AppNav role={user.role} section="student" userId={user.id} />
      <div className="app-shell-main mx-auto max-w-6xl px-3 py-5 sm:px-4 sm:py-7 md:py-8">
        {children}
      </div>
    </div>
  );
}
