"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ContestType } from "@prisma/client";
import type {
  ClassPerformance,
  StudentClassRow,
} from "@/lib/class-performance";

export type RankSort =
  | "readiness"
  | "accuracy"
  | "effort"
  | "answers"
  | "sessions"
  | "xp"
  | "struggles"
  | "recent";

export type ContestFilter = "ALL" | ContestType;

type ClassBoardContextValue = {
  data: ClassPerformance;
  hosted: ContestType[];
  contest: ContestFilter;
  setContest: (c: ContestFilter) => void;
  sort: RankSort;
  setSort: (s: RankSort) => void;
  query: string;
  setQuery: (q: string) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  selected: StudentClassRow | null;
  ranked: StudentClassRow[];
};

const ClassBoardContext = createContext<ClassBoardContextValue | null>(null);

function sortStudents(
  list: StudentClassRow[],
  sort: RankSort,
  contest: ContestFilter
): StudentClassRow[] {
  const scoped = list.map((s) => {
    if (contest === "ALL") return s;
    const c = s.contests.find((x) => x.contest === contest);
    const strengths = s.strengths.filter((t) => t.contest === contest);
    const struggles = s.struggles.filter((t) => t.contest === contest);
    const topicMap = s.topicMap.filter((t) => t.contest === contest);
    if (!c || c.attempts === 0) {
      return {
        ...s,
        accuracy: 0,
        answers: 0,
        correct: 0,
        sessions: 0,
        readinessScore: 0,
        strengths,
        struggles,
        topicMap,
      };
    }
    return {
      ...s,
      accuracy: c.accuracy,
      answers: c.attempts,
      correct: c.correct,
      sessions: c.sessions,
      strengths,
      struggles,
      topicMap,
    };
  });

  const copy = [...scoped];
  switch (sort) {
    case "accuracy":
      return copy.sort((a, b) => {
        if (!!a.answers !== !!b.answers) return a.answers ? -1 : 1;
        return b.accuracy - a.accuracy || b.answers - a.answers;
      });
    case "effort":
      return copy.sort(
        (a, b) => b.practiceSec - a.practiceSec || b.answers - a.answers
      );
    case "answers":
      return copy.sort(
        (a, b) => b.answers - a.answers || b.accuracy - a.accuracy
      );
    case "sessions":
      return copy.sort(
        (a, b) => b.sessions - a.sessions || b.answers - a.answers
      );
    case "xp":
      return copy.sort((a, b) => b.xp - a.xp);
    case "struggles":
      return copy.sort(
        (a, b) =>
          b.struggles.length - a.struggles.length ||
          a.accuracy - b.accuracy ||
          b.answers - a.answers
      );
    case "recent":
      return copy.sort((a, b) => {
        const ta = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
        const tb = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
        return tb - ta;
      });
    case "readiness":
    default:
      return copy.sort(
        (a, b) => b.readinessScore - a.readinessScore || b.xp - a.xp
      );
  }
}

export function ClassBoardProvider({
  data,
  hosted = [],
  children,
}: {
  data: ClassPerformance;
  hosted?: ContestType[];
  children: ReactNode;
}) {
  const [contest, setContest] = useState<ContestFilter>(() =>
    hosted.length === 1 ? hosted[0] : "ALL"
  );
  const [sort, setSort] = useState<RankSort>("accuracy");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const ranked = useMemo(() => {
    let list = sortStudents(data.students, sort, contest);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.username.toLowerCase().includes(q)
      );
    }
    return list;
  }, [data.students, sort, contest, query]);

  const selected = useMemo(
    () =>
      ranked.find((s) => s.id === selectedId) ??
      data.students.find((s) => s.id === selectedId) ??
      null,
    [ranked, data.students, selectedId]
  );

  const value = useMemo(
    () => ({
      data,
      hosted,
      contest,
      setContest,
      sort,
      setSort,
      query,
      setQuery,
      selectedId,
      setSelectedId,
      selected,
      ranked,
    }),
    [
      data,
      hosted,
      contest,
      sort,
      query,
      selectedId,
      selected,
      ranked,
    ]
  );

  return (
    <ClassBoardContext.Provider value={value}>
      {children}
    </ClassBoardContext.Provider>
  );
}

export function useClassBoard() {
  const ctx = useContext(ClassBoardContext);
  if (!ctx) {
    throw new Error("useClassBoard must be used within ClassBoardProvider");
  }
  return ctx;
}
