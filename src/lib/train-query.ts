/** Build train hub query string from a recommendation. Safe for client bundles. */
export function recommendationToTrainQuery(rec: {
  mode: string;
  problemCount: number;
  topics: string[];
  difficultyMin: number;
  difficultyMax: number;
  timeLimitSec: number | null;
  [key: string]: unknown;
}): string {
  const params = new URLSearchParams();
  params.set("mode", rec.mode);
  params.set("count", String(rec.problemCount));
  if (rec.topics.length) params.set("topics", rec.topics.join(","));
  params.set("diffMin", String(rec.difficultyMin));
  params.set("diffMax", String(rec.difficultyMax));
  if (rec.timeLimitSec != null && rec.timeLimitSec > 0) {
    params.set("minutes", String(Math.max(1, Math.round(rec.timeLimitSec / 60))));
  } else {
    params.set("minutes", "0");
  }
  params.set("smart", "1");
  return params.toString();
}
