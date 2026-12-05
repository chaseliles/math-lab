import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireInstructor } from "@/lib/session";
import { assertCanManageProblem } from "@/lib/course-bank";
import { safeJsonParse, safeReturnPath } from "@/lib/utils";
import { PageShell } from "@/components/ui/PageHero";
import { ProblemEditor } from "./ProblemEditor";

export default async function ProblemEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ returnTo?: string }>;
}) {
  const user = await requireInstructor();
  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const returnTo = safeReturnPath(sp.returnTo, "/instructor/content");
  const backLabel = returnTo.startsWith("/instructor/import")
    ? "← Back to import review"
    : returnTo.includes("job=")
      ? "← Back to packet filter"
      : "← Back to studio";

  try {
    await assertCanManageProblem(user, id);
  } catch {
    notFound();
  }
  const p = await prisma.problemBankItem.findUnique({ where: { id } });
  if (!p) notFound();

  const interaction = safeJsonParse<{
    choices?: { id: string; label: string }[];
  }>(p.interactionJson, {});
  const choicesLines = (interaction.choices || [])
    .map((c) => c.label)
    .join("\n");
  const tags = safeJsonParse<string[]>(p.tagsJson, []).join(", ");
  const imageUrls = safeJsonParse<string[]>(p.imageRelsJson, []);

  return (
    <PageShell className="!space-y-0">
      <ProblemEditor
        returnTo={returnTo}
        backLabel={backLabel}
        problem={{
          id: p.id,
          contest: p.contest,
          topic: p.topic,
          subtopic: p.subtopic,
          promptMd: p.promptMd,
          answerType: p.answerType,
          canonicalAnswer: p.canonicalAnswer,
          solutionMd: p.solutionMd,
          wikiMd: p.wikiMd,
          rubricHints: p.rubricHints,
          choicesLines,
          difficulty: p.difficulty,
          tolerance: p.tolerance,
          status: p.status,
          sourceMeet: p.sourceMeet,
          sourceYear: p.sourceYear,
          sourceProblemNumbers: p.sourceProblemNumbers,
          stemGroupId: p.stemGroupId,
          tags,
          imageUrls,
          imageRelsJson: p.imageRelsJson,
        }}
      />
    </PageShell>
  );
}
