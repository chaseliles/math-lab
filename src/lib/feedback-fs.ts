import fs from "fs";
import path from "path";

/** Feedback files live in ./feedback next to the app (git-ignored). Override with FEEDBACK_DIR. */
export function feedbackRoot(): string {
  return path.resolve(process.env.FEEDBACK_DIR || path.join(process.cwd(), "feedback"));
}

export type FeedbackFileRecord = {
  id: string;
  createdAt: string;
  updatedAt?: string;
  status: string;
  severity: string;
  title: string;
  description: string;
  pageUrl: string;
  courseId?: string | null;
  assignmentId?: string | null;
  problemId?: string | null;
  answerType?: string | null;
  problemPromptPreview?: string;
  userId?: string | null;
  userUsername?: string | null;
  userRole?: string | null;
  userAgent?: string;
  screenshotPath?: string | null;
  clientContext?: unknown;
  instructorNote?: string;
};

function ensureDirs() {
  const root = feedbackRoot();
  fs.mkdirSync(root, { recursive: true });
  fs.mkdirSync(path.join(root, "screenshots"), { recursive: true });
  return root;
}

export function appendIssueJsonl(record: FeedbackFileRecord) {
  const root = ensureDirs();
  const file = path.join(root, "issues.jsonl");
  fs.appendFileSync(file, JSON.stringify(record) + "\n", "utf8");
}

export function saveScreenshot(
  id: string,
  buffer: Buffer,
  ext: string
): string {
  const root = ensureDirs();
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
  const rel = `screenshots/${id}.${safeExt}`;
  fs.writeFileSync(path.join(root, rel), buffer);
  return `feedback/${rel}`.replace(/\\/g, "/");
}

/**
 * Rewrite OPEN.md for the coding agent.
 * Only **instructor-approved** items (status IN_PROGRESS) belong here.
 * Student reports stay OPEN until an instructor clicks “Approve for fix”.
 */
export function rewriteOpenMarkdown(approvedItems: FeedbackFileRecord[]) {
  const root = ensureDirs();
  const lines: string[] = [
    "# Math Lab open feedback",
    "",
    "Tell the coding agent: **Read `feedback/OPEN.md` and fix open issues.**",
    "",
    "These items were **approved by an instructor** for fixing.",
    "Student reports that are still waiting for approval do **not** appear here.",
    "",
    `Updated: ${new Date().toISOString()}`,
    "",
    `Approved for fix: **${approvedItems.length}**`,
    "",
  ];

  if (approvedItems.length === 0) {
    lines.push("_No instructor-approved issues waiting for a fix._", "");
  } else {
    for (const item of approvedItems) {
      lines.push(`## ${item.id} — ${item.title}`);
      lines.push("");
      lines.push(`- **Status:** ${item.status}`);
      lines.push(`- **Severity:** ${item.severity}`);
      lines.push(`- **When:** ${item.createdAt}`);
      lines.push(`- **Page:** \`${item.pageUrl || "?"}\``);
      if (item.courseId) lines.push(`- **Course:** \`${item.courseId}\``);
      if (item.assignmentId)
        lines.push(`- **Assignment:** \`${item.assignmentId}\``);
      if (item.problemId) lines.push(`- **Problem:** \`${item.problemId}\``);
      if (item.answerType) lines.push(`- **Answer type:** ${item.answerType}`);
      if (item.userUsername) lines.push(`- **Reporter:** ${item.userUsername}`);
      if (item.screenshotPath)
        lines.push(`- **Screenshot:** \`${item.screenshotPath}\``);
      lines.push("");
      lines.push("### Description");
      lines.push("");
      lines.push(item.description || "_(empty)_");
      lines.push("");
      if (item.problemPromptPreview) {
        lines.push("### Problem preview");
        lines.push("");
        lines.push("```");
        lines.push(item.problemPromptPreview);
        lines.push("```");
        lines.push("");
      }
      if (item.instructorNote) {
        lines.push("### Instructor note");
        lines.push("");
        lines.push(item.instructorNote);
        lines.push("");
      }
      lines.push("---");
      lines.push("");
    }
  }

  fs.writeFileSync(path.join(root, "OPEN.md"), lines.join("\n"), "utf8");
}

/** Map Prisma rows → OPEN.md file records (approved / IN_PROGRESS only). */
export function toFeedbackFileRecords(
  rows: Array<{
    id: string;
    createdAt: Date | string;
    status: string;
    severity: string;
    title: string;
    description: string;
    pageUrl: string;
    courseId?: string | null;
    assignmentId?: string | null;
    problemId?: string | null;
    answerType?: string | null;
    promptPreview?: string | null;
    screenshotRel?: string | null;
    instructorNote?: string | null;
    reporter?: { username?: string | null } | null;
  }>
): FeedbackFileRecord[] {
  return rows.map((o) => ({
    id: o.id,
    createdAt:
      typeof o.createdAt === "string"
        ? o.createdAt
        : o.createdAt.toISOString(),
    status: o.status,
    severity: o.severity,
    title: o.title,
    description: o.description,
    pageUrl: o.pageUrl,
    courseId: o.courseId,
    assignmentId: o.assignmentId,
    problemId: o.problemId,
    answerType: o.answerType,
    problemPromptPreview: o.promptPreview || "",
    userUsername: o.reporter?.username || undefined,
    screenshotPath: o.screenshotRel,
    instructorNote: o.instructorNote || undefined,
  }));
}

export function absoluteScreenshotPath(relFromFeedback: string): string | null {
  if (!relFromFeedback) return null;
  const cleaned = relFromFeedback
    .replace(/^feedback[\\/]/, "")
    .replace(/^\.?[\\/]/, "");
  const root = feedbackRoot();
  const full = path.join(root, cleaned);
  if (!full.startsWith(root)) return null;
  return full;
}
