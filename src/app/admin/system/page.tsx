import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import { updateScoringPack, updateSystemConfig } from "@/lib/admin-actions";

export default async function AdminSystemPage() {
  const packs = await prisma.scoringPack.findMany({
    orderBy: { contest: "asc" },
  });
  const config = await prisma.systemConfig.findUnique({
    where: { id: "default" },
  });

  return (
    <PageShell>
      <PageHero
        accent="admin"
        badge="Admin · Ops"
        title="System"
        titleAccent="Config"
        description="Scoring packs, school JSON config, and environment settings."
        stats={[
          {
            label: "scoring packs",
            value: packs.length,
            tone: "text-violet-300",
          },
        ]}
      />

      <ContentWell className="space-y-3">
      <Card>
        <h2 className="font-bold">School config (JSON)</h2>
        <form action={updateSystemConfig} className="mt-3 space-y-3">
          <textarea
            name="json"
            rows={6}
            defaultValue={config?.json || "{}"}
            className="w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 font-mono text-xs text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
          />
          <button
            type="submit"
            className="lab-pill lab-pill-solid"
          >
            Save config
          </button>
        </form>
      </Card>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-700">Scoring packs</h2>
        {packs.map((p) => (
          <Card key={p.id}>
            <h3 className="font-bold">
              {p.name}{" "}
              <span className="text-sm font-normal text-slate-500">
                ({p.contest})
              </span>
            </h3>
            <form action={updateScoringPack} className="mt-3 space-y-2">
              <input type="hidden" name="id" value={p.id} />
              <textarea
                name="rulesJson"
                rows={5}
                defaultValue={p.rulesJson}
                className="w-full rounded-lg border border-white/10 bg-[#07070a] px-3 py-2 font-mono text-xs text-[var(--lab-ink,#f3f5fb)] outline-none focus:border-white/30"
              />
              <button
                type="submit"
                className="lab-pill lab-pill-ghost"
              >
                Update rules
              </button>
            </form>
          </Card>
        ))}
      </div>
      </ContentWell>
    </PageShell>
  );
}
