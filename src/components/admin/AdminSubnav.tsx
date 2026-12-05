"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string; match?: "exact" | "prefix" }[] = [
  { href: "/admin", label: "Overview", match: "exact" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/stats", label: "Statistics" },
  { href: "/admin/system", label: "System" },
  { href: "/admin/backups", label: "Backups" },
  { href: "/admin/audit", label: "Audit" },
];

/** Secondary admin nav — school ops focus. */
export function AdminSubnav() {
  const pathname = usePathname() || "/admin";

  return (
    <nav
      aria-label="Admin sections"
      className="flex flex-wrap gap-1.5 rounded-full border border-white/10 bg-white/[0.04] p-1"
    >
      {LINKS.map((link) => {
        const active =
          link.match === "exact"
            ? pathname === link.href
            : pathname === link.href || pathname.startsWith(link.href + "/");
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "lab-pill lab-pill-sm",
              active ? "lab-pill-solid" : "lab-pill-ghost"
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
