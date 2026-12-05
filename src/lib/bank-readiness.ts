import { Prisma, type ContestType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { CONTESTS, CONTEST_LIST } from "@/lib/contests";
import {
  CALC_SECTIONS,
  matchCalcSection,
  mockReadiness,
  type AssemblyProblem,
} from "@/lib/mock-assembly";
import { DEFAULT_RULES } from "@/lib/scoring";

export type TopicCoverage = {
  topic: string;
  published: number;
  withWiki: number;
};

export type DifficultyCoverage = {
  difficulty: number;
  published: number;
};

export type ContestReadiness = {
  contest: ContestType;
  name: string;
  target: number;
  published: number;
  eligible: number;
  drafts: number;
  withWiki: number;
  wikiPct: number;
  ready: boolean;
  shortBy: number;
  calcSections?: { id: string; label: string; available: number; target: number }[];
  topics: TopicCoverage[];
  difficulties: DifficultyCoverage[];
};

export type BankReadinessReport = {
  contests: ContestReadiness[];
  readyCount: number;
  shortCount: number;
};

export async function buildBankReadiness(
  contest?: ContestType,
  courseIds?: string[] | "all"
): Promise<BankReadinessReport> {
  const contests = contest
    ? CONTEST_LIST.filter((c) => c.id === contest)
    : CONTEST_LIST;
  const courseWhere =
    courseIds === "all"
      ? {}
      : courseIds?.length
        ? { courseId: { in: courseIds } }
        : { id: { in: [] as string[] } };

  const contestIds = contests.map((c) => c.id);
  const courseSql =
    courseIds === "all"
      ? Prisma.empty
      : courseIds?.length
        ? Prisma.sql`AND courseId IN (${Prisma.join(courseIds)})`
        : Prisma.sql`AND 0`;

  const [publishedRows, draftGroups] =
    contestIds.length === 0
      ? [[], []]
      : await Promise.all([
          prisma.$queryRaw<
            {
              id: string;
              contest: ContestType;
              topic: string;
              difficulty: number | bigint;
              answerType: AssemblyProblem["answerType"];
              stemGroupId: string;
              tagsJson: string;
              hasWiki: number | bigint;
            }[]
          >(Prisma.sql`
            SELECT
              id,
              contest,
              topic,
              difficulty,
              answerType,
              stemGroupId,
              tagsJson,
              CASE
                WHEN TRIM(COALESCE(wikiMd, '')) != '' THEN 1
                ELSE 0
              END AS hasWiki
            FROM ProblemBankItem
            WHERE status = 'PUBLISHED'
              AND contest IN (${Prisma.join(contestIds)})
              ${courseSql}
          `),
          prisma.problemBankItem.groupBy({
            by: ["contest"],
            where: {
              status: "DRAFT",
              contest: { in: contestIds },
              ...courseWhere,
            },
            _count: { _all: true },
          }),
        ]);

  const byContest = new Map<ContestType, typeof publishedRows>();
  for (const row of publishedRows) {
    const list = byContest.get(row.contest) || [];
    list.push(row);
    byContest.set(row.contest, list);
  }
  const draftsByContest = new Map(
    draftGroups.map((g) => [g.contest, g._count._all])
  );

  const rows: ContestReadiness[] = [];
  for (const c of contests) {
    const published = byContest.get(c.id) || [];
    const draftCount = draftsByContest.get(c.id) || 0;

    const assembly = published.map((p) => ({
      id: p.id,
      contest: p.contest,
      topic: p.topic,
      difficulty: Number(p.difficulty) || 3,
      answerType: p.answerType,
      stemGroupId: p.stemGroupId,
      tagsJson: p.tagsJson,
    }));
    const target = DEFAULT_RULES[c.id].problemCount;
    const readiness = mockReadiness(c.id, assembly, target);
    const withWiki = published.filter((p) => Number(p.hasWiki) === 1).length;

    const topicMap = new Map<string, TopicCoverage>();
    for (const topic of CONTESTS[c.id].topics) {
      topicMap.set(topic, { topic, published: 0, withWiki: 0 });
    }
    for (const p of published) {
      const key = p.topic || "(untagged)";
      const cur = topicMap.get(key) || {
        topic: key,
        published: 0,
        withWiki: 0,
      };
      cur.published += 1;
      if (Number(p.hasWiki) === 1) cur.withWiki += 1;
      topicMap.set(key, cur);
    }

    const diffMap = new Map<number, number>();
    for (let d = 1; d <= 5; d++) diffMap.set(d, 0);
    for (const p of published) {
      const d = Math.min(5, Math.max(1, Number(p.difficulty) || 3));
      diffMap.set(d, (diffMap.get(d) || 0) + 1);
    }

    let calcSections = readiness.calcSections;
    if (c.id === "CALCULATOR" && !calcSections) {
      const counts = { numerical: 0, stated: 0, geometry: 0 };
      for (const p of assembly) {
        const s = matchCalcSection(p);
        if (s) counts[s]++;
      }
      calcSections = CALC_SECTIONS.map((s) => ({
        id: s.id,
        label: s.label,
        available: counts[s.id],
        target: s.count,
      }));
    }

    rows.push({
      contest: c.id,
      name: c.name,
      target,
      published: published.length,
      eligible: readiness.available,
      drafts: draftCount,
      withWiki,
      wikiPct: published.length
        ? Math.round((100 * withWiki) / published.length)
        : 0,
      ready: readiness.ready,
      shortBy: Math.max(0, target - readiness.available),
      calcSections,
      topics: [...topicMap.values()].sort((a, b) => a.topic.localeCompare(b.topic)),
      difficulties: [...diffMap.entries()].map(([difficulty, published]) => ({
        difficulty,
        published,
      })),
    });
  }

  return {
    contests: rows,
    readyCount: rows.filter((r) => r.ready).length,
    shortCount: rows.filter((r) => !r.ready).length,
  };
}
