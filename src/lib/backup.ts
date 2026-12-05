/**
 * Dynamic-data backup / restore for Math Lab.
 * Stores JSON snapshots under private/backups/ (not site code/structure).
 */
import fs from "fs";
import path from "path";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";

export const BACKUP_TYPES = [
  "problems",
  "users",
  "courses",
  "shortcuts",
  "videos",
  "sessions",
  "feedback",
  "import_jobs",
  "scoring_packs",
  "system_config",
] as const;

export type BackupType = (typeof BACKUP_TYPES)[number];

export type BackupMeta = {
  id: string;
  createdAt: string;
  createdById: string | null;
  createdByUsername: string | null;
  label: string;
  types: BackupType[];
  counts: Record<string, number>;
  sizeBytes: number;
  note: string;
};

export type BackupRetention = {
  maxCount: number;
  maxAgeDays: number;
};

const DEFAULT_RETENTION: BackupRetention = {
  maxCount: 20,
  maxAgeDays: 30,
};

export function backupsRoot() {
  const root = path.join(process.cwd(), "private", "backups");
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export function backupDir(id: string) {
  return path.join(backupsRoot(), id);
}

export function listBackupMetas(): BackupMeta[] {
  const root = backupsRoot();
  const dirs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const metas: BackupMeta[] = [];
  for (const id of dirs) {
    const metaPath = path.join(root, id, "meta.json");
    if (!fs.existsSync(metaPath)) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as BackupMeta;
      metas.push(meta);
    } catch {
      // skip corrupt
    }
  }
  return metas.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getBackupMeta(id: string): BackupMeta | null {
  const metaPath = path.join(backupDir(id), "meta.json");
  if (!fs.existsSync(metaPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(metaPath, "utf8")) as BackupMeta;
  } catch {
    return null;
  }
}

export async function getRetention(): Promise<BackupRetention> {
  const cfg = await prisma.systemConfig.findUnique({ where: { id: "default" } });
  const json = safeJsonParse<Record<string, unknown>>(cfg?.json || "{}", {});
  const r = (json.backupRetention || {}) as Partial<BackupRetention>;
  return {
    maxCount:
      typeof r.maxCount === "number" && r.maxCount > 0
        ? Math.min(200, r.maxCount)
        : DEFAULT_RETENTION.maxCount,
    maxAgeDays:
      typeof r.maxAgeDays === "number" && r.maxAgeDays > 0
        ? Math.min(3650, r.maxAgeDays)
        : DEFAULT_RETENTION.maxAgeDays,
  };
}

export async function setRetention(ret: BackupRetention) {
  const cfg = await prisma.systemConfig.findUnique({ where: { id: "default" } });
  const json = safeJsonParse<Record<string, unknown>>(cfg?.json || "{}", {});
  json.backupRetention = {
    maxCount: Math.max(1, Math.min(200, ret.maxCount)),
    maxAgeDays: Math.max(1, Math.min(3650, ret.maxAgeDays)),
  };
  await prisma.systemConfig.upsert({
    where: { id: "default" },
    create: { id: "default", json: JSON.stringify(json) },
    update: { json: JSON.stringify(json) },
  });
}

async function collectData(types: BackupType[]) {
  const data: Record<string, unknown> = {};
  const counts: Record<string, number> = {};
  const set = new Set(types);

  if (set.has("problems")) {
    const rows = await prisma.problemBankItem.findMany();
    data.problems = rows;
    counts.problems = rows.length;
  }
  if (set.has("users")) {
    const rows = await prisma.user.findMany();
    data.users = rows;
    counts.users = rows.length;
  }
  if (set.has("courses")) {
    const courses = await prisma.course.findMany();
    const enrollments = await prisma.enrollment.findMany();
    const modules = await prisma.module.findMany();
    const lessons = await prisma.lesson.findMany();
    const resources = await prisma.resource.findMany();
    const assignments = await prisma.assignment.findMany();
    const assignmentProblems = await prisma.assignmentProblem.findMany();
    data.courses = {
      courses,
      enrollments,
      modules,
      lessons,
      resources,
      assignments,
      assignmentProblems,
    };
    counts.courses = courses.length;
    counts.enrollments = enrollments.length;
  }
  if (set.has("shortcuts")) {
    const rows = await prisma.shortcut.findMany();
    data.shortcuts = rows;
    counts.shortcuts = rows.length;
  }
  if (set.has("videos")) {
    const rows = await prisma.videoLink.findMany();
    data.videos = rows;
    counts.videos = rows.length;
  }
  if (set.has("sessions")) {
    const sessions = await prisma.attemptSession.findMany();
    const answers = await prisma.attemptAnswer.findMany();
    data.sessions = { sessions, answers };
    counts.sessions = sessions.length;
    counts.answers = answers.length;
  }
  if (set.has("feedback")) {
    const rows = await prisma.siteFeedback.findMany();
    data.feedback = rows;
    counts.feedback = rows.length;
  }
  if (set.has("import_jobs")) {
    const rows = await prisma.importJob.findMany();
    data.import_jobs = rows;
    counts.import_jobs = rows.length;
  }
  if (set.has("scoring_packs")) {
    const rows = await prisma.scoringPack.findMany();
    data.scoring_packs = rows;
    counts.scoring_packs = rows.length;
  }
  if (set.has("system_config")) {
    const rows = await prisma.systemConfig.findMany();
    data.system_config = rows;
    counts.system_config = rows.length;
  }

  return { data, counts };
}

function copyProblemUploads(destRoot: string) {
  const src = path.join(process.cwd(), "public", "uploads", "problems");
  const dest = path.join(destRoot, "uploads", "problems");
  if (!fs.existsSync(src)) return 0;
  let n = 0;
  const walk = (dir: string, rel = "") => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const from = path.join(dir, ent.name);
      const toDir = path.join(dest, rel);
      fs.mkdirSync(toDir, { recursive: true });
      if (ent.isDirectory()) {
        walk(from, path.join(rel, ent.name));
      } else {
        fs.copyFileSync(from, path.join(toDir, ent.name));
        n++;
      }
    }
  };
  walk(src);
  return n;
}

function restoreProblemUploads(backupRoot: string) {
  const src = path.join(backupRoot, "uploads", "problems");
  const dest = path.join(process.cwd(), "public", "uploads", "problems");
  if (!fs.existsSync(src)) return 0;
  let n = 0;
  const walk = (dir: string, rel = "") => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const from = path.join(dir, ent.name);
      const toDir = path.join(dest, rel);
      fs.mkdirSync(toDir, { recursive: true });
      if (ent.isDirectory()) {
        walk(from, path.join(rel, ent.name));
      } else {
        fs.copyFileSync(from, path.join(toDir, ent.name));
        n++;
      }
    }
  };
  walk(src);
  return n;
}

export async function createBackup(opts: {
  types: BackupType[];
  label?: string;
  note?: string;
  createdById?: string | null;
  createdByUsername?: string | null;
}): Promise<BackupMeta> {
  const types =
    opts.types.length > 0
      ? opts.types.filter((t) => (BACKUP_TYPES as readonly string[]).includes(t))
      : [...BACKUP_TYPES];

  const id = `${new Date().toISOString().replace(/[:.]/g, "-")}_${randomBytes(3).toString("hex")}`;
  const dir = backupDir(id);
  fs.mkdirSync(dir, { recursive: true });

  const { data, counts } = await collectData(types);
  if (types.includes("problems")) {
    counts.uploadFiles = copyProblemUploads(dir);
  }

  const payload = {
    version: 1,
    createdAt: new Date().toISOString(),
    types,
    data,
  };
  const dataPath = path.join(dir, "data.json");
  fs.writeFileSync(dataPath, JSON.stringify(payload), "utf8");

  let sizeBytes = fs.statSync(dataPath).size;
  const uploadsDir = path.join(dir, "uploads");
  if (fs.existsSync(uploadsDir)) {
    const addSize = (d: string) => {
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, ent.name);
        if (ent.isDirectory()) addSize(p);
        else sizeBytes += fs.statSync(p).size;
      }
    };
    addSize(uploadsDir);
  }

  const meta: BackupMeta = {
    id,
    createdAt: payload.createdAt,
    createdById: opts.createdById || null,
    createdByUsername: opts.createdByUsername || null,
    label: opts.label?.trim() || `Backup ${new Date().toLocaleString()}`,
    types,
    counts,
    sizeBytes,
    note: opts.note || "",
  };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 2));

  await pruneBackups();
  return meta;
}

export type RestoreMode = "merge" | "replace";

const DATE_KEYS = new Set([
  "createdAt",
  "updatedAt",
  "submittedAt",
  "startedAt",
  "endsAt",
  "completedAt",
  "gradedAt",
  "resolvedAt",
  "dueAt",
  "publishedAt",
]);

/** Revive ISO date strings for Prisma DateTime fields */
function reviveRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row };
  for (const [k, v] of Object.entries(out)) {
    if (DATE_KEYS.has(k) && typeof v === "string" && v) {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) out[k] = d;
    }
  }
  return out;
}

export async function restoreBackup(
  id: string,
  opts: {
    types?: BackupType[];
    mode?: RestoreMode;
  } = {}
): Promise<{ restored: Record<string, number> }> {
  const dir = backupDir(id);
  const dataPath = path.join(dir, "data.json");
  if (!fs.existsSync(dataPath)) {
    throw new Error("Backup data not found");
  }
  const payload = JSON.parse(fs.readFileSync(dataPath, "utf8")) as {
    data: Record<string, unknown>;
    types: BackupType[];
  };
  const mode = opts.mode || "merge";
  const types = (
    opts.types?.length ? opts.types : payload.types || BACKUP_TYPES
  ).filter((t) => (BACKUP_TYPES as readonly string[]).includes(t));

  const restored: Record<string, number> = {};
  const data = payload.data || {};

  // Order matters for FKs
  if (types.includes("users") && data.users) {
    const rows = (data.users as Array<Record<string, unknown>>).map(reviveRow);
    for (const row of rows) {
      const { id: uid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.user.upsert({
        where: { id: uid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.users = rows.length;
  }

  if (types.includes("scoring_packs") && data.scoring_packs) {
    const rows = (data.scoring_packs as Array<Record<string, unknown>>).map(
      reviveRow
    );
    if (mode === "replace") await prisma.scoringPack.deleteMany();
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.scoringPack.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.scoring_packs = rows.length;
  }

  if (types.includes("system_config") && data.system_config) {
    const rows = (data.system_config as Array<Record<string, unknown>>).map(
      reviveRow
    );
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.systemConfig.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.system_config = rows.length;
  }

  if (types.includes("courses") && data.courses) {
    const bundle = data.courses as {
      courses: Array<Record<string, unknown>>;
      enrollments: Array<Record<string, unknown>>;
      modules: Array<Record<string, unknown>>;
      lessons: Array<Record<string, unknown>>;
      resources: Array<Record<string, unknown>>;
      assignments: Array<Record<string, unknown>>;
      assignmentProblems: Array<Record<string, unknown>>;
    };
    if (mode === "replace") {
      await prisma.assignmentProblem.deleteMany();
      await prisma.assignment.deleteMany();
      await prisma.resource.deleteMany();
      await prisma.lesson.deleteMany();
      await prisma.module.deleteMany();
      await prisma.enrollment.deleteMany();
      await prisma.course.deleteMany();
    }
    const upsertMany = async (
      rows: Array<Record<string, unknown>> | undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      model: { upsert: (args: any) => Promise<unknown> }
    ) => {
      for (const raw of rows || []) {
        const row = reviveRow(raw);
        const { id: rid, ...rest } = row as {
          id: string;
        } & Record<string, unknown>;
        await model.upsert({
          where: { id: rid },
          create: row,
          update: rest,
        });
      }
    };
    await upsertMany(bundle.courses, prisma.course);
    await upsertMany(bundle.enrollments, prisma.enrollment);
    await upsertMany(bundle.modules, prisma.module);
    await upsertMany(bundle.lessons, prisma.lesson);
    await upsertMany(bundle.resources, prisma.resource);
    await upsertMany(bundle.assignments, prisma.assignment);
    await upsertMany(bundle.assignmentProblems, prisma.assignmentProblem);
    restored.courses = (bundle.courses || []).length;
  }

  if (types.includes("problems") && data.problems) {
    const rows = (data.problems as Array<Record<string, unknown>>).map(
      reviveRow
    );
    if (mode === "replace") {
      await prisma.attemptAnswer.deleteMany();
      await prisma.assignmentProblem.deleteMany();
      await prisma.aiThread.deleteMany({ where: { problemId: { not: null } } });
      await prisma.problemBankItem.deleteMany();
    }
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.problemBankItem.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.problems = rows.length;
    restored.uploadFiles = restoreProblemUploads(dir);
  }

  if (types.includes("shortcuts") && data.shortcuts) {
    const rows = (data.shortcuts as Array<Record<string, unknown>>).map(
      reviveRow
    );
    if (mode === "replace") await prisma.shortcut.deleteMany();
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.shortcut.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.shortcuts = rows.length;
  }

  if (types.includes("videos") && data.videos) {
    const rows = (data.videos as Array<Record<string, unknown>>).map(reviveRow);
    if (mode === "replace") await prisma.videoLink.deleteMany();
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.videoLink.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.videos = rows.length;
  }

  if (types.includes("sessions") && data.sessions) {
    const bundle = data.sessions as {
      sessions: Array<Record<string, unknown>>;
      answers: Array<Record<string, unknown>>;
    };
    if (mode === "replace") {
      await prisma.attemptAnswer.deleteMany();
      await prisma.attemptSession.deleteMany();
    }
    for (const raw of bundle.sessions || []) {
      const row = reviveRow(raw);
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.attemptSession.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    for (const raw of bundle.answers || []) {
      const row = reviveRow(raw);
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.attemptAnswer.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.sessions = (bundle.sessions || []).length;
  }

  if (types.includes("feedback") && data.feedback) {
    const rows = (data.feedback as Array<Record<string, unknown>>).map(
      reviveRow
    );
    if (mode === "replace") await prisma.siteFeedback.deleteMany();
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.siteFeedback.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.feedback = rows.length;
  }

  if (types.includes("import_jobs") && data.import_jobs) {
    const rows = (data.import_jobs as Array<Record<string, unknown>>).map(
      reviveRow
    );
    if (mode === "replace") await prisma.importJob.deleteMany();
    for (const row of rows) {
      const { id: rid, ...rest } = row as { id: string } & Record<string, unknown>;
      await prisma.importJob.upsert({
        where: { id: rid },
        create: row as never,
        update: rest as never,
      });
    }
    restored.import_jobs = rows.length;
  }

  return { restored };
}

export function deleteBackup(id: string) {
  const dir = backupDir(id);
  if (!fs.existsSync(dir)) throw new Error("Backup not found");
  // safety: only under backups root
  const root = backupsRoot();
  if (!path.resolve(dir).startsWith(path.resolve(root))) {
    throw new Error("Invalid backup path");
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

export async function pruneBackups(): Promise<{ deleted: string[] }> {
  const retention = await getRetention();
  const metas = listBackupMetas();
  const deleted: string[] = [];
  const now = Date.now();
  const maxAgeMs = retention.maxAgeDays * 24 * 60 * 60 * 1000;

  for (const m of metas) {
    const age = now - new Date(m.createdAt).getTime();
    if (age > maxAgeMs) {
      try {
        deleteBackup(m.id);
        deleted.push(m.id);
      } catch {
        // ignore
      }
    }
  }

  const remaining = listBackupMetas();
  if (remaining.length > retention.maxCount) {
    const overflow = remaining.slice(retention.maxCount);
    for (const m of overflow) {
      try {
        deleteBackup(m.id);
        deleted.push(m.id);
      } catch {
        // ignore
      }
    }
  }

  return { deleted };
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
