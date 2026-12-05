import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import { archiveProblem } from "@/lib/admin-actions-content";

export default async function AdminContentPage() {
  const problems = await prisma.problemBankItem.findMany({
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: { author: { select: { name: true } } },
  });
  const imports = await prisma.importJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { user: { select: { name: true } } },
  });

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin · Ops"
        title="Content"
        titleAccent="Moderation"
        description="Quick bank overview. Prefer Content Studio for day-to-day editing."
        stats={[
          {
            label: "shown",
            value: problems.length,
            tone: "text-violet-300",
          },
          {
            label: "imports",
            value: imports.length,
            tone: "text-indigo-300",
          },
        ]}
      />
      <section className="space-y-3">
        <h2 className="font-bold">Problems</h2>
        <ContentWell className="space-y-3">
        {problems.map((p) => (
          <Card key={p.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase text-slate-500">
                  {p.contest} · {p.topic} · {p.status} · {p.author?.name || "—"}
                </p>
                <p className="mt-1 line-clamp-2 text-sm">{p.promptMd}</p>
              </div>
              {p.status !== "ARCHIVED" && (
                <form action={archiveProblem}>
                  <input type="hidden" name="id" value={p.id} />
                  <button
                    type="submit"
                    className="text-sm text-rose-600 hover:underline"
                  >
                    Archive
                  </button>
                </form>
              )}
            </div>
          </Card>
        ))}
        </ContentWell>
      </section>
      <section>
        <h2 className="mb-3 font-bold">Import jobs</h2>
        <ContentWell>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-[var(--lab-faint,#9a9ba3)]">
                <tr>
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Contest</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {imports.map((j) => (
                  <tr key={j.id} className="border-t">
                    <td className="px-4 py-3">{j.fileName}</td>
                    <td className="px-4 py-3">{j.user.name}</td>
                    <td className="px-4 py-3">{j.contest}</td>
                    <td className="px-4 py-3">{j.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ContentWell>
      </section>
    </PageShell>
  );
}
