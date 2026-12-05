import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";

export default async function AuditPage() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 150,
    include: { actor: { select: { name: true, username: true } } },
  });

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin · Ops"
        title="Audit"
        titleAccent="Log"
        description="Who changed roles, reset passwords, or ran admin tools."
        stats={[
          { label: "events", value: logs.length, tone: "text-violet-300" },
        ]}
      />
      <ContentWell>
        <Card className="!shadow-none">
          <ul className="divide-y divide-slate-100 text-sm">
            {logs.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap justify-between gap-2 py-3"
              >
                <div>
                  <p className="font-medium">
                    {l.actor?.name || "system"} · {l.action}
                  </p>
                  <p className="text-xs text-slate-500">
                    {l.target} {l.metaJson !== "{}" ? `· ${l.metaJson}` : ""}
                  </p>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {!logs.length && (
              <li className="py-6 text-slate-500">No audit events yet.</li>
            )}
          </ul>
        </Card>
      </ContentWell>
    </PageShell>
  );
}
