import Link from "next/link";
import { CONTEST_LIST, contestPath } from "@/lib/contests";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import { enabledContests } from "@/lib/course-settings";
import { getStudentCourseContext } from "@/lib/course-context";
import { DEFAULT_RULES } from "@/lib/scoring";
import { mockReadiness } from "@/lib/mock-assembly";
import { MockBankReadiness } from "@/components/contest/MockBankReadiness";
import { HidePageScrollbar } from "@/components/ui/HidePageScrollbar";
import { MockStartControls } from "@/components/contest/MockStartControls";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PracticeTestsPage({
  searchParams,
}: {
  searchParams?: Promise<{ e?: string }>;
}) {
  const user = await requireUser();
  // Vary the RSC payload when events change so the client cache cannot reuse
  // a prefetched mocks page from before the student updated signups.
  if (searchParams) await searchParams;
  const history = await prisma.attemptSession.findMany({
    where: { userId: user.id, mode: "CONTEST", status: "SUBMITTED" },
    orderBy: { submittedAt: "desc" },
    take: 20,
  });
  const { settings, courseTitle, signups } = await getStudentCourseContext(
    user.id
  );
  const offered = CONTEST_LIST.filter((c) =>
    enabledContests(settings).includes(c.id)
  );
  const contests = signups.length
    ? offered.filter((c) => signups.includes(c.id))
    : offered;

  const { studentPublishedProblemWhere } = await import("@/lib/course-bank");
  const bankScope = await studentPublishedProblemWhere(user.id);
  const contestIds = contests.map((c) => c.id);
  const bankItems = contestIds.length
    ? await prisma.problemBankItem.findMany({
        where: { contest: { in: contestIds }, ...bankScope },
        select: {
          id: true,
          contest: true,
          topic: true,
          difficulty: true,
          answerType: true,
          stemGroupId: true,
          tagsJson: true,
        },
      })
    : [];
  const bankByContest = contests.map((c) => {
    const items = bankItems.filter((item) => item.contest === c.id);
    const rules = DEFAULT_RULES[c.id];
    const readiness = mockReadiness(c.id, items, rules.problemCount);
    return { contestId: c.id, readiness, rules };
  });
  const readinessMap = new Map(
    bankByContest.map((b) => [b.contestId, b])
  );

  return (
    <PageShell>
      <HidePageScrollbar />
      <PageHero
        accent="contest"
        badge={courseTitle ? `Course · ${courseTitle}` : "Practice"}
        title="Mock"
        titleAccent="Tests"
        description="Full-length, paper-style simulations with official timing and scoring. Questions are assembled from your bank with a rising difficulty curve — layout matches the real contest form."
        stats={[
          {
            label: "history",
            value: history.length,
            tone: "text-cyan-300",
          },
        ]}
      />

      <div className="grid items-stretch gap-4 md:grid-cols-3">
        {contests.map((c) => {
          const info = readinessMap.get(c.id);
          const readiness = info?.readiness;
          const rules = info?.rules ?? DEFAULT_RULES[c.id];
          const scoring =
            c.id === "NUMBER_SENSE"
              ? `+${rules.correctPoints} / ${rules.wrongPoints} / skip-through-last`
              : `+${rules.correctPoints} / ${rules.wrongPoints} / blanks free`;

          return (
            <Card key={c.id} className="flex h-full flex-col">
              <div className="min-h-0 flex-1">
                <h2 className="text-lg font-bold text-slate-900">{c.name}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {c.problemCount} problems · {Math.round(c.timeLimitSec / 60)}{" "}
                  minutes
                </p>
                <p className="mt-1 text-xs text-slate-500">{scoring}</p>
                <ul className="mt-3 list-inside list-disc text-xs text-slate-500">
                  <li>Paper-style continuous form</li>
                  <li>Official timer · auto-submit</li>
                  {c.id === "NUMBER_SENSE" ? (
                    <li>No-erase answer blanks</li>
                  ) : c.id === "CALCULATOR" ? (
                    <li>Cycles: calc → word → geometry (harder each round)</li>
                  ) : (
                    <li>Always multiple choice · A–E under each stem</li>
                  )}
                  <li>Score report + marked booklet</li>
                </ul>

                {readiness ? (
                  <MockBankReadiness
                    available={readiness.available}
                    target={readiness.target}
                    ready={readiness.ready}
                    calcSections={readiness.calcSections}
                  />
                ) : null}
              </div>

              <div className="mt-auto space-y-2 pt-4">
                <MockStartControls
                  contest={c.id}
                  ready={!!readiness?.ready}
                />
                <Link
                  href={`/app/train/${contestPath(c.id)}`}
                  className="inline-block text-xs font-medium underline decoration-white/25 underline-offset-2"
                >
                  Train topics
                </Link>
              </div>
            </Card>
          );
        })}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold text-slate-900">
          Your mock history
        </h2>
        <ContentWell>
          <div className="overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-[var(--lab-faint,#9a9ba3)]">
                <tr>
                  <th className="px-4 py-3">Contest</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Correct / Wrong / Skip</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr
                    key={h.id}
                    className="border-t border-white/8 hover:bg-white/[0.04]"
                  >
                    <td className="px-4 py-3 font-medium">
                      <Link
                        href={`/app/session/${h.id}`}
                        className="underline decoration-white/25 underline-offset-2"
                      >
                        {h.contest.replace(/_/g, " ")}
                      </Link>
                      {h.topicFilter?.includes("partial") ? (
                        <span className="ml-2 rounded-full border border-amber-300/30 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100">
                          partial
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/app/session/${h.id}`}
                        className="hover:underline"
                      >
                        {h.totalScore} / {h.maxPossible}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {h.correctCount} / {h.wrongCount} / {h.skipCount}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {h.submittedAt
                        ? new Date(h.submittedAt).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
                {!history.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No full mock tests yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ContentWell>
      </section>
    </PageShell>
  );
}
