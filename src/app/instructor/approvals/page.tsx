import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { instructorProblemWhere } from "@/lib/course-bank";
import { MathText } from "@/components/math/MathText";
import { Card } from "@/components/ui/Card";
import {
  ContentWell,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import {
  approveShortcutForm,
  rejectShortcutForm,
  updatePendingShortcut,
} from "@/lib/shortcut-actions";
import {
  approveAllDraftProblems,
  approveAllPendingContent,
  approveAllShortcuts,
  archivePendingProblem,
  publishPendingProblem,
  resolveFlaggedIssue,
} from "@/lib/approval-actions";
import { ApproveAllButton } from "./ApproveAllButton";
import Link from "next/link";

const CONTEST_LABEL: Record<string, string> = {
  NUMBER_SENSE: "Number Sense",
  CALCULATOR: "Calculator",
  MATHEMATICS: "Mathematics",
};

/**
 * Unified queue for student/Grok-submitted content that needs instructor
 * sign-off before students see it in the library (shortcuts first; expandable).
 */
export default async function ContentApprovalsPage() {
  const user = await requireInstructor();
  const draftWhere = await instructorProblemWhere(user);
  const pendingShortcuts = await prisma.shortcut.findMany({
    where: { pendingReview: true },
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { name: true, username: true, role: true } },
    },
  });

  const [draftProblems, flagged] = await Promise.all([
    prisma.problemBankItem.findMany({
      where: { status: "DRAFT", ...draftWhere },
      orderBy: { updatedAt: "desc" },
      take: 40,
      select: {
        id: true,
        contest: true,
        topic: true,
        promptMd: true,
        author: { select: { name: true, username: true } },
      },
    }),
    prisma.siteFeedback.findMany({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS"] },
        problemId: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { reporter: { select: { name: true, username: true } } },
    }),
  ]);

  const flaggedProblemIds = [
    ...new Set(flagged.map((f) => f.problemId).filter((id): id is string => !!id)),
  ];
  const flaggedProblems = flaggedProblemIds.length
    ? await prisma.problemBankItem.findMany({
        where: { id: { in: flaggedProblemIds } },
        select: { id: true, contest: true, topic: true, promptMd: true },
      })
    : [];
  const flaggedProblemById = new Map(flaggedProblems.map((p) => [p.id, p]));

  const total = pendingShortcuts.length + draftProblems.length + flagged.length;
  const approvable = pendingShortcuts.length + draftProblems.length;

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Review"
        title="Content"
        titleAccent="Approvals"
        description="Shortcuts, generated drafts, and flagged problems in one queue."
        stats={[
          {
            label: "pending",
            value: total,
            tone: total ? "text-amber-300" : "text-emerald-300",
          },
          {
            label: "shortcuts",
            value: pendingShortcuts.length,
            tone: "text-violet-300",
          },
          {
            label: "drafts",
            value: draftProblems.length,
            tone: "text-sky-300",
          },
          {
            label: "flagged",
            value: flagged.length,
            tone: "text-rose-300",
          },
        ]}
        actions={
          <HeroActions>
            <ApproveAllButton
              count={approvable}
              label="Approve all"
              confirmLabel={`Publish ${pendingShortcuts.length} shortcut${pendingShortcuts.length === 1 ? "" : "s"} and ${draftProblems.length} draft${draftProblems.length === 1 ? "" : "s"}? Flagged issues stay open.`}
              action={approveAllPendingContent}
            />
            <HeroActionLink href="/instructor/content" icon="→">
              Content studio
            </HeroActionLink>
            <HeroActionLink href="/instructor/feedback" icon="→">
              All issues
            </HeroActionLink>
          </HeroActions>
        }
      />
      <ContentWell className="space-y-6">
        {!total && (
          <p className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-[color:var(--lab-dim)]">
            Nothing waiting. Shortcut drafts, generated problems, and flagged
            items show up here.
          </p>
        )}

        {pendingShortcuts.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Shortcut tips
                </h2>
                <p className="text-sm text-slate-500">
                  Grok drafts from library search · approve only if contest-ready
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ApproveAllButton
                  variant="section"
                  count={pendingShortcuts.length}
                  label="Approve all tips"
                  confirmLabel={`Publish ${pendingShortcuts.length} shortcut tip${pendingShortcuts.length === 1 ? "" : "s"} to the library?`}
                  action={approveAllShortcuts}
                />
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-[#fcd34d]">
                  {pendingShortcuts.length} pending
                </span>
              </div>
            </div>

            {pendingShortcuts.map((s) => (
              <Card key={s.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                      Shortcut · {CONTEST_LABEL[s.contest] || s.contest}
                      {s.topic ? ` · ${s.topic}` : ""}
                    </p>
                    <h3 className="shortcut-title mt-1 text-xl font-bold text-slate-900">
                      <MathText className="text-xl font-bold text-slate-900 prose-p:my-0">
                        {s.title}
                      </MathText>
                    </h3>
                    {s.sourceQuery ? (
                      <p className="mt-1 text-sm text-slate-500">
                        Student searched:{" "}
                        <span className="font-medium text-slate-700">
                          “{s.sourceQuery}”
                        </span>
                        {s.author
                          ? ` · requested by ${s.author.name || s.author.username}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={approveShortcutForm}>
                      <input type="hidden" name="id" value={s.id} />
                      <button
                        type="submit"
                        className="lab-pill lab-pill-solid"
                      >
                        Approve & publish
                      </button>
                    </form>
                    <form action={rejectShortcutForm}>
                      <input type="hidden" name="id" value={s.id} />
                      <button
                        type="submit"
                        className="lab-pill lab-pill-ghost text-[#fb7185]"
                      >
                        Reject
                      </button>
                    </form>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--lab-dim)]">
                  <MathText>{s.bodyMd}</MathText>
                </div>

                <details className="rounded-lg border border-white/10 bg-white/[0.04]">
                  <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-600">
                    Edit before approve
                  </summary>
                  <form action={updatePendingShortcut} className="space-y-2 p-3">
                    <input type="hidden" name="id" value={s.id} />
                    <label className="block text-xs font-semibold text-slate-500">
                      Topic
                      <input
                        name="topic"
                        defaultValue={s.topic}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-normal text-slate-800"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-500">
                      Title (use $…$ for math)
                      <input
                        name="title"
                        defaultValue={s.title}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-normal text-slate-800"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-500">
                      Body (Markdown + LaTeX)
                      <textarea
                        name="bodyMd"
                        defaultValue={s.bodyMd}
                        rows={10}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs font-normal text-slate-800"
                      />
                    </label>
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-200 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                      Save edits
                    </button>
                  </form>
                </details>
              </Card>
            ))}
          </section>
        )}

        {draftProblems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Generated drafts
                </h2>
                <p className="text-sm text-slate-500">
                  AI or import drafts waiting to be published to the bank.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ApproveAllButton
                  variant="section"
                  count={draftProblems.length}
                  label="Publish all drafts"
                  confirmLabel={`Publish ${draftProblems.length} draft problem${draftProblems.length === 1 ? "" : "s"} to the bank?`}
                  action={approveAllDraftProblems}
                />
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-900">
                  {draftProblems.length} drafts
                </span>
              </div>
            </div>
            {draftProblems.map((p) => (
              <Card key={p.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                      Draft · {CONTEST_LABEL[p.contest] || p.contest}
                      {p.topic ? ` · ${p.topic}` : ""}
                    </p>
                    <div className="mt-1 line-clamp-3 text-sm text-slate-700">
                      <MathText>{p.promptMd}</MathText>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {p.author?.name || p.author?.username || "No author"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/instructor/content/problems/${p.id}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold"
                    >
                      Edit
                    </Link>
                    <form action={publishPendingProblem}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="lab-pill lab-pill-solid">
                        Publish
                      </button>
                    </form>
                    <form action={archivePendingProblem}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="lab-pill lab-pill-ghost text-[#fb7185]">
                        Archive
                      </button>
                    </form>
                  </div>
                </div>
              </Card>
            ))}
          </section>
        )}

        {flagged.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Flagged problems
                </h2>
                <p className="text-sm text-slate-500">
                  Student or coach reports tied to a bank item.
                </p>
              </div>
              <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-bold text-[#fb7185]">
                {flagged.length} flagged
              </span>
            </div>
            {flagged.map((f) => {
              const problem = f.problemId
                ? flaggedProblemById.get(f.problemId)
                : undefined;
              return (
              <Card key={f.id} className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
                      Flag · {f.severity}
                      {problem
                        ? ` · ${CONTEST_LABEL[problem.contest] || problem.contest}`
                        : ""}
                      {problem?.topic ? ` · ${problem.topic}` : ""}
                    </p>
                    <h3 className="font-bold text-slate-900">{f.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{f.description}</p>
                    {problem?.promptMd ? (
                      <div className="mt-2 line-clamp-3 rounded-lg bg-white/[0.04] px-3 py-2 text-sm text-[color:var(--lab-dim)]">
                        <MathText>{problem.promptMd}</MathText>
                      </div>
                    ) : null}
                    <p className="mt-1 text-xs text-slate-500">
                      {f.reporter?.name || f.reporter?.username || "Anonymous"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {f.problemId ? (
                      <Link
                        href={`/instructor/content/problems/${f.problemId}`}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold"
                      >
                        Open problem
                      </Link>
                    ) : null}
                    <form action={resolveFlaggedIssue}>
                      <input type="hidden" name="id" value={f.id} />
                      <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white">
                        Mark resolved
                      </button>
                    </form>
                  </div>
                </div>
              </Card>
              );
            })}
          </section>
        )}
      </ContentWell>
    </PageShell>
  );
}
