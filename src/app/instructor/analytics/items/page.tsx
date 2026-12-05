import Link from "next/link";
import { requireInstructor } from "@/lib/session";
import { prisma } from "@/lib/db";
import { coursesForInstructorWhere } from "@/lib/course-access";
import { buildItemAnalysis } from "@/lib/item-analysis";
import { parseContest } from "@/lib/contests";
import { instructorHostedMetas } from "@/lib/hosted-contests";
import {
  ContentWell,
  HeroActionLink,
  HeroActions,
  PageHero,
  PageShell,
} from "@/components/ui/PageHero";
import { rewriteProblemWiki } from "@/lib/approval-actions";

export default async function ItemAnalysisPage({
  searchParams,
}: {
  searchParams?: Promise<{ contest?: string; assignmentId?: string }>;
}) {
  const user = await requireInstructor();
  const hosted = await instructorHostedMetas(user);
  const sp = searchParams ? await searchParams : {};
  const contest = parseContest(sp.contest || "") || undefined;
  const assignmentId = sp.assignmentId || undefined;
  const courses = await prisma.course.findMany({
    where: coursesForInstructorWhere(user),
    select: { id: true },
  });
  const courseIds =
    user.role === "ADMIN" ? undefined : courses.map((c) => c.id);

  const rows = await buildItemAnalysis({
    contest,
    assignmentId,
    courseIds,
    limit: 80,
  });

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Analytics"
        title="Item"
        titleAccent="Analysis"
        description="Which stems are killing the team. Low accuracy + lots of attempts first."
        stats={[
          { label: "items", value: rows.length, tone: "text-rose-300" },
        ]}
        actions={
          <HeroActions>
            <HeroActionLink href="/instructor/analytics" icon="→">
              Class analytics
            </HeroActionLink>
            <HeroActionLink href="/instructor/content" icon="→">
              Studio
            </HeroActionLink>
          </HeroActions>
        }
      />
      <ContentWell>
        <div className="mb-3 flex flex-wrap gap-2 text-sm">
          {hosted.length > 1 ? (
            <Link href="/instructor/analytics/items" className="font-semibold text-indigo-700">
              All
            </Link>
          ) : null}
          {hosted.map((c) => (
            <Link
              key={c.id}
              href={`/instructor/analytics/items?contest=${c.id}`}
              className="text-slate-600 hover:underline"
            >
              {c.shortName}
            </Link>
          ))}
        </div>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">Problem</th>
              <th>Topic</th>
              <th>n</th>
              <th>%</th>
              <th>Common miss</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.problemId} className="border-t border-slate-100">
                <td className="py-2">
                  <Link
                    href={`/instructor/content/problems/${r.problemId}`}
                    className="text-indigo-700 hover:underline"
                  >
                    {r.promptPreview || r.problemId}
                  </Link>
                </td>
                <td className="text-slate-600">{r.topic}</td>
                <td className="tabular-nums">{r.attempts}</td>
                <td
                  className={`tabular-nums font-semibold ${
                    r.accuracy < 40 ? "text-rose-700" : "text-slate-800"
                  }`}
                >
                  {r.accuracy}%
                </td>
                <td className="max-w-[10rem] truncate font-mono text-xs text-slate-600">
                  {r.commonWrong
                    ? `${r.commonWrong} (${r.commonWrongN})`
                    : "—"}
                </td>
                <td>
                  <form action={rewriteProblemWiki}>
                    <input type="hidden" name="id" value={r.problemId} />
                    <button className="text-xs font-semibold text-indigo-700 hover:underline">
                      Rewrite wiki
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={6} className="py-6 text-slate-500">
                  No graded answers yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </ContentWell>
    </PageShell>
  );
}
