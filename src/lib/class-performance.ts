import { Prisma, type ContestType, type PracticeMode } from "@prisma/client";
import { prisma } from "@/lib/db";
import { MIN_RANK_ATTEMPTS } from "@/lib/performance-format";
import { parseContestSignups } from "@/lib/student-contests";

export {
  formatPracticeTime,
  contestLabel,
} from "@/lib/performance-format";

export type TopicSlice = {
  contest: ContestType;
  topic: string;
  attempts: number;
  correct: number;
  accuracy: number;
};

export type ContestSlice = {
  contest: ContestType;
  attempts: number;
  correct: number;
  accuracy: number;
  sessions: number;
};

export type StudentClassRow = {
  id: string;
  name: string;
  username: string;
  xp: number;
  level: number;
  courses: string[];
  answers: number;
  correct: number;
  accuracy: number;
  sessions: number;
  /** Sum of session wall time (startedAt → submittedAt), seconds */
  practiceSec: number;
  /** Sum of per-answer timeMs when populated */
  answerTimeMs: number;
  lastActiveAt: string | null;
  strengths: TopicSlice[];
  struggles: TopicSlice[];
  /** All practiced topics (for class heatmap) */
  topicMap: TopicSlice[];
  contests: ContestSlice[];
  /** Composite 0–100 for default rank: accuracy + effort + volume */
  readinessScore: number;
  /** Contests the student signed up to compete in */
  signedContests: string[];
};

export type ClassTopicCell = {
  contest: ContestType;
  topic: string;
  studentsPracticed: number;
  totalAttempts: number;
  avgAccuracy: number;
  /** Students with ≥3 attempts and accuracy &lt; 60% */
  strugglingCount: number;
  /** Students with ≥3 attempts and accuracy ≥ 80% */
  strongCount: number;
};

export type ClassPerformance = {
  students: StudentClassRow[];
  topics: ClassTopicCell[];
  summary: {
    studentCount: number;
    activeLast7d: number;
    totalSessions: number;
    totalAnswers: number;
    classAccuracy: number;
    totalPracticeSec: number;
  };
};

type RawStudent = {
  id: string;
  name: string;
  username: string;
  xp: number;
  level: number;
  enrollments: {
    contestSignupsJson: string;
    course: { title: string };
  }[];
};

type TopicBucket = {
  userId: string;
  contest: ContestType;
  topic: string;
  correct: number;
  wrong: number;
  answerTimeMs: number;
  lastSubmittedAt: Date | null;
};

const ID_CHUNK = 400;

/**
 * Aggregate class-wide training signals for the instructor board.
 * One batched read — no N+1 per student.
 * Heatmap totals are grouped in SQL (students × topics), not one row per answer.
 */
export async function buildClassPerformance(opts?: {
  /**
   * Limit to students enrolled in courses this instructor can access
   * (owner or co-instructor). Omit for admin / all students.
   */
  courseOwnerId?: string;
  /** Topic heatmap needs graded answers. Roster pages can skip it. */
  heatmap?: boolean;
  /** Dashboard: only contests this coach hosts. Omit for the full roster. */
  contests?: ContestType[];
}): Promise<ClassPerformance> {
  const staffId = opts?.courseOwnerId;
  const studentWhere = {
    role: "STUDENT" as const,
    ...(staffId
      ? {
          enrollments: {
            some: {
              course: {
                OR: [
                  { ownerId: staffId },
                  { instructors: { some: { userId: staffId } } },
                ],
              },
            },
          },
        }
      : {}),
  };

  const students = await prisma.user.findMany({
    where: studentWhere,
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      username: true,
      xp: true,
      level: true,
      enrollments: {
        select: {
          contestSignupsJson: true,
          course: { select: { title: true } },
        },
      },
    },
  });

  if (!students.length) {
    return emptyClass();
  }

  const ids = students.map((s) => s.id);
  const contests = opts?.contests;

  const [sessions, buckets] = await Promise.all([
    loadSubmittedSessions(ids, contests),
    opts?.heatmap === false
      ? Promise.resolve([] as TopicBucket[])
      : loadTopicBuckets(ids, contests),
  ]);

  return assembleClass(students, sessions, buckets);
}

async function loadSubmittedSessions(
  ids: string[],
  contests?: ContestType[]
) {
  if (contests && !contests.length) return [];
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    chunks.push(ids.slice(i, i + ID_CHUNK));
  }
  const parts = await Promise.all(
    chunks.map((slice) =>
      prisma.attemptSession.findMany({
        where: {
          userId: { in: slice },
          status: "SUBMITTED",
          ...(contests ? { contest: { in: contests } } : {}),
        },
        select: {
          id: true,
          userId: true,
          contest: true,
          mode: true,
          startedAt: true,
          submittedAt: true,
          totalScore: true,
          maxPossible: true,
        },
      })
    )
  );
  return parts.flat();
}

/** Graded answers rolled up by student, contest, and topic. */
async function loadTopicBuckets(
  ids: string[],
  contests?: ContestType[]
): Promise<TopicBucket[]> {
  if (!ids.length || (contests && !contests.length)) return [];
  const contestSql = contests
    ? Prisma.sql`AND (
        CASE
          WHEN p.contest IS NOT NULL AND p.contest != '' THEN p.contest
          ELSE s.contest
        END
      ) IN (${Prisma.join(contests)})`
    : Prisma.empty;

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    chunks.push(ids.slice(i, i + ID_CHUNK));
  }

  const parts = await Promise.all(
    chunks.map((slice) =>
      prisma.$queryRaw<
        {
          userId: string;
          contest: string;
          topic: string;
          correct: number | bigint;
          wrong: number | bigint;
          answerTimeMs: number | bigint;
          lastSubmittedAt: string | Date | bigint | number | null;
        }[]
      >(Prisma.sql`
        SELECT
          s.userId AS userId,
          CASE
            WHEN p.contest IS NOT NULL AND p.contest != '' THEN p.contest
            ELSE s.contest
          END AS contest,
          CASE
            WHEN TRIM(COALESCE(p.topic, '')) = '' THEN 'General'
            ELSE TRIM(p.topic)
          END AS topic,
          SUM(CASE WHEN a.isCorrect = 1 THEN 1 ELSE 0 END) AS correct,
          SUM(CASE WHEN a.isCorrect = 1 THEN 0 ELSE 1 END) AS wrong,
          SUM(CASE WHEN a.timeMs > 0 THEN a.timeMs ELSE 0 END) AS answerTimeMs,
          MAX(s.submittedAt) AS lastSubmittedAt
        FROM AttemptAnswer a
        INNER JOIN AttemptSession s ON s.id = a.sessionId
        INNER JOIN ProblemBankItem p ON p.id = a.problemId
        WHERE s.status = 'SUBMITTED'
          AND a.isCorrect IS NOT NULL
          AND s.userId IN (${Prisma.join(slice)})
          ${contestSql}
        GROUP BY
          s.userId,
          CASE
            WHEN p.contest IS NOT NULL AND p.contest != '' THEN p.contest
            ELSE s.contest
          END,
          CASE
            WHEN TRIM(COALESCE(p.topic, '')) = '' THEN 'General'
            ELSE TRIM(p.topic)
          END
      `)
    )
  );

  return parts.flat().map((r) => ({
    userId: r.userId,
    contest: r.contest as ContestType,
    topic: r.topic || "General",
    correct: Number(r.correct) || 0,
    wrong: Number(r.wrong) || 0,
    answerTimeMs: Number(r.answerTimeMs) || 0,
    lastSubmittedAt: sqlDate(r.lastSubmittedAt),
  }));
}

function sqlDate(value: string | Date | bigint | number | null): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return value;
  const n =
    typeof value === "bigint"
      ? Number(value)
      : typeof value === "number"
        ? value
        : Number.NaN;
  if (Number.isFinite(n)) {
    // Prisma SQLite DateTime is unix milliseconds.
    return new Date(n);
  }
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function emptyClass(): ClassPerformance {
  return {
    students: [],
    topics: [],
    summary: {
      studentCount: 0,
      activeLast7d: 0,
      totalSessions: 0,
      totalAnswers: 0,
      classAccuracy: 0,
      totalPracticeSec: 0,
    },
  };
}

function assembleClass(
  students: RawStudent[],
  sessions: {
    id: string;
    userId: string;
    contest: ContestType;
    mode: PracticeMode;
    startedAt: Date;
    submittedAt: Date | null;
    totalScore: number;
    maxPossible: number;
  }[],
  buckets: TopicBucket[]
): ClassPerformance {
  type TopicAcc = {
    contest: ContestType;
    topic: string;
    correct: number;
    wrong: number;
  };
  type ContestAcc = {
    contest: ContestType;
    correct: number;
    wrong: number;
    sessions: number;
  };

  const byUser = new Map<
    string,
    {
      topics: Map<string, TopicAcc>;
      contests: Map<ContestType, ContestAcc>;
      answers: number;
      correct: number;
      practiceSec: number;
      answerTimeMs: number;
      sessions: number;
      lastActive: number;
    }
  >();

  for (const s of students) {
    byUser.set(s.id, {
      topics: new Map(),
      contests: new Map(),
      answers: 0,
      correct: 0,
      practiceSec: 0,
      answerTimeMs: 0,
      sessions: 0,
      lastActive: 0,
    });
  }

  for (const sess of sessions) {
    const u = byUser.get(sess.userId);
    if (!u) continue;
    u.sessions++;
    if (sess.submittedAt) {
      const t = sess.submittedAt.getTime();
      if (t > u.lastActive) u.lastActive = t;
      const wall = Math.max(
        0,
        Math.min(
          3 * 60 * 60,
          (sess.submittedAt.getTime() - sess.startedAt.getTime()) / 1000
        )
      );
      u.practiceSec += wall;
    }
    const c = u.contests.get(sess.contest) || {
      contest: sess.contest,
      correct: 0,
      wrong: 0,
      sessions: 0,
    };
    c.sessions++;
    if (!buckets.length && sess.maxPossible > 0) {
      c.correct += sess.totalScore;
      c.wrong += Math.max(0, sess.maxPossible - sess.totalScore);
      u.answers += sess.maxPossible;
      u.correct += sess.totalScore;
    }
    u.contests.set(sess.contest, c);
  }

  // Class topic rollup across students
  const classTopicStudents = new Map<
    string,
    {
      contest: ContestType;
      topic: string;
      studentAcc: Map<string, { correct: number; wrong: number }>;
    }
  >();

  for (const b of buckets) {
    const u = byUser.get(b.userId);
    if (!u) continue;
    const contest = b.contest;
    const topic = (b.topic || "General").trim() || "General";
    const correct = b.correct;
    const wrong = b.wrong;

    u.answers += correct + wrong;
    u.correct += correct;
    u.answerTimeMs += Math.max(0, b.answerTimeMs || 0);
    if (b.lastSubmittedAt) {
      const t = b.lastSubmittedAt.getTime();
      if (!Number.isNaN(t) && t > u.lastActive) u.lastActive = t;
    }

    const tKey = `${contest}|${topic}`;
    const ta = u.topics.get(tKey) || {
      contest,
      topic,
      correct: 0,
      wrong: 0,
    };
    ta.correct += correct;
    ta.wrong += wrong;
    u.topics.set(tKey, ta);

    const ca = u.contests.get(contest) || {
      contest,
      correct: 0,
      wrong: 0,
      sessions: 0,
    };
    ca.correct += correct;
    ca.wrong += wrong;
    u.contests.set(contest, ca);

    let ct = classTopicStudents.get(tKey);
    if (!ct) {
      ct = {
        contest,
        topic,
        studentAcc: new Map(),
      };
      classTopicStudents.set(tKey, ct);
    }
    const sa = ct.studentAcc.get(b.userId) || { correct: 0, wrong: 0 };
    sa.correct += correct;
    sa.wrong += wrong;
    ct.studentAcc.set(b.userId, sa);
  }

  const rows: StudentClassRow[] = students.map((s) => {
    const u = byUser.get(s.id)!;
    const accuracy = u.answers
      ? Math.round((100 * u.correct) / u.answers)
      : 0;

    const topicSlices: TopicSlice[] = [...u.topics.values()].map((t) => {
      const attempts = t.correct + t.wrong;
      return {
        contest: t.contest,
        topic: t.topic,
        attempts,
        correct: t.correct,
        accuracy: attempts ? Math.round((100 * t.correct) / attempts) : 0,
      };
    });

    const ranked = topicSlices.filter((t) => t.attempts >= MIN_RANK_ATTEMPTS);
    const strengths = [...ranked]
      .filter((t) => t.accuracy >= 75)
      .sort((a, b) => b.accuracy - a.accuracy || b.attempts - a.attempts)
      .slice(0, 3);
    const struggles = [...ranked]
      .filter((t) => t.accuracy < 50)
      .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
      .slice(0, 3);

    const contestSlices: ContestSlice[] = [...u.contests.values()].map((c) => {
      const attempts = c.correct + c.wrong;
      return {
        contest: c.contest,
        attempts,
        correct: c.correct,
        accuracy: attempts ? Math.round((100 * c.correct) / attempts) : 0,
        sessions: c.sessions,
      };
    });

    // Effort: log-ish practice minutes + answers volume
    const practiceMin = u.practiceSec / 60;
    const effortNorm = Math.min(100, practiceMin * 2 + u.answers * 1.2);
    const volumeNorm = Math.min(100, u.answers * 2.5);
    const readinessScore = Math.round(
      0.5 * accuracy + 0.25 * effortNorm + 0.25 * volumeNorm
    );

    return {
      id: s.id,
      name: s.name || "Student",
      username: s.username,
      xp: s.xp,
      level: s.level,
      courses: s.enrollments.map((e) => e.course.title),
      signedContests: [
        ...new Set(
          s.enrollments.flatMap((e) =>
            parseContestSignups(e.contestSignupsJson)
          )
        ),
      ],
      answers: u.answers,
      correct: u.correct,
      accuracy,
      sessions: u.sessions,
      practiceSec: Math.round(u.practiceSec),
      answerTimeMs: u.answerTimeMs,
      lastActiveAt: u.lastActive ? new Date(u.lastActive).toISOString() : null,
      strengths,
      struggles,
      topicMap: topicSlices,
      contests: contestSlices,
      readinessScore,
    };
  });

  // Default sort for ranking: readiness desc
  rows.sort((a, b) => b.readinessScore - a.readinessScore || b.xp - a.xp);

  const topics: ClassTopicCell[] = [...classTopicStudents.values()]
    .map((ct) => {
      let totalAttempts = 0;
      let weightedAcc = 0;
      let strugglingCount = 0;
      let strongCount = 0;
      for (const sa of ct.studentAcc.values()) {
        const attempts = sa.correct + sa.wrong;
        totalAttempts += attempts;
        const acc = attempts ? (100 * sa.correct) / attempts : 0;
        weightedAcc += acc * attempts;
        if (attempts >= MIN_RANK_ATTEMPTS) {
          if (acc < 60) strugglingCount++;
          if (acc >= 80) strongCount++;
        }
      }
      return {
        contest: ct.contest,
        topic: ct.topic,
        studentsPracticed: ct.studentAcc.size,
        totalAttempts,
        avgAccuracy: totalAttempts
          ? Math.round(weightedAcc / totalAttempts)
          : 0,
        strugglingCount,
        strongCount,
      };
    })
    .sort((a, b) => a.avgAccuracy - b.avgAccuracy || b.totalAttempts - a.totalAttempts);

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const totalAnswers = rows.reduce((s, r) => s + r.answers, 0);
  const totalCorrect = rows.reduce((s, r) => s + r.correct, 0);
  const totalPracticeSec = rows.reduce((s, r) => s + r.practiceSec, 0);
  const totalSessions = rows.reduce((s, r) => s + r.sessions, 0);

  return {
    students: rows,
    topics,
    summary: {
      studentCount: rows.length,
      activeLast7d: rows.filter(
        (r) => r.lastActiveAt && new Date(r.lastActiveAt).getTime() >= weekAgo
      ).length,
      totalSessions,
      totalAnswers,
      classAccuracy: totalAnswers
        ? Math.round((100 * totalCorrect) / totalAnswers)
        : 0,
      totalPracticeSec,
    },
  };
}


