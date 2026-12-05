import { Outfit } from "next/font/google";
import { AppNav } from "@/components/layout/Shell";
import { AdminSubnav } from "@/components/admin/AdminSubnav";
import { requireAdmin } from "@/lib/session";
import "@/components/ui/page-hero.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();
  return (
    <div className={`app-page-bg ${outfit.className}`}>
      <AppNav role={user.role} section="admin" userId={user.id} />
      <div className="app-shell-main mx-auto max-w-6xl space-y-4 px-3 py-5 sm:px-4 sm:py-7 md:py-8">
        <AdminSubnav />
        {children}
      </div>
    </div>
  );
}
