import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { ContentWell, PageHero, PageShell } from "@/components/ui/PageHero";
import {
  ResourceLibraryClient,
  type LibraryItem,
  type PendingPreview,
} from "@/components/library/ResourceLibraryClient";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams?: Promise<{ kind?: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  const staff = isStaff(session?.user?.role);
  const sp = searchParams ? await searchParams : {};
  const initialKind =
    sp.kind === "tip" || sp.kind === "video" ? sp.kind : "ALL";

  const [tipRows, videoRows] = await Promise.all([
    prisma.shortcut.findMany({
      where: { published: true, pendingReview: false },
      orderBy: [{ contest: "asc" }, { position: "asc" }, { title: "asc" }],
      include: {
        ratings: { select: { stars: true, userId: true } },
      },
    }),
    prisma.videoLink.findMany({
      where: { published: true },
      orderBy: [{ contest: "asc" }, { position: "asc" }, { title: "asc" }],
    }),
  ]);

  const items: LibraryItem[] = [
    ...tipRows.map((s) => {
      const count = s.ratings.length;
      const sum = s.ratings.reduce((a, r) => a + r.stars, 0);
      const avg = count ? sum / count : 0;
      const mine = userId
        ? s.ratings.find((r) => r.userId === userId)?.stars ?? null
        : null;
      return {
        kind: "tip" as const,
        id: s.id,
        contest: s.contest,
        topic: s.topic,
        title: s.title,
        bodyMd: s.bodyMd,
        position: s.position,
        avgStars: Math.round(avg * 10) / 10,
        ratingCount: count,
        myStars: mine,
      };
    }),
    ...videoRows.map((v) => ({
      kind: "video" as const,
      id: v.id,
      contest: v.contest,
      topic: v.topic,
      title: v.title,
      description: v.description,
      url: v.url,
      position: v.position,
    })),
  ];

  const pendingRows = userId
    ? await prisma.shortcut.findMany({
        where: {
          pendingReview: true,
          ...(staff ? {} : { authorId: userId }),
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      })
    : [];

  const pendingPreviews: PendingPreview[] = pendingRows.map((s) => ({
    id: s.id,
    contest: s.contest,
    topic: s.topic,
    title: s.title,
    bodyMd: s.bodyMd,
    sourceQuery: s.sourceQuery,
  }));

  const tipCount = items.filter((i) => i.kind === "tip").length;
  const videoCount = items.filter((i) => i.kind === "video").length;

  return (
    <PageShell>
      <PageHero
        accent="student"
        badge="Learn"
        title="Resource"
        titleAccent="Library"
        description="Mental-math tips and contest videos in one place. Search, filter by contest, rate tips, and watch videos on-site."
        stats={[
          { label: "items", value: items.length, tone: "text-teal-300" },
          { label: "tips", value: tipCount, tone: "text-indigo-300" },
          { label: "videos", value: videoCount, tone: "text-rose-300" },
          {
            label: "previews",
            value: pendingPreviews.length,
            tone: "text-amber-200",
          },
        ]}
      />
      <ContentWell>
        <ResourceLibraryClient
          items={items}
          pendingPreviews={pendingPreviews}
          initialKind={initialKind}
        />
      </ContentWell>
    </PageShell>
  );
}
