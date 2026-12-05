/**
 * Extract text and images from PDF uploads.
 * Contest packets often use vector figures — render full pages to PNG.
 */
import fs from "fs";
import path from "path";
import { PNG } from "pngjs";

export async function extractTextFromUpload(
  buf: Buffer,
  fileName: string,
  mimeType?: string
): Promise<{ text: string; pageCount?: number; method: string }> {
  const lower = fileName.toLowerCase();
  const isText =
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    (mimeType || "").startsWith("text/");

  if (isText) {
    return { text: buf.toString("utf8"), method: "text" };
  }

  const isPdf =
    lower.endsWith(".pdf") ||
    mimeType === "application/pdf" ||
    buf.slice(0, 5).toString() === "%PDF-";

  if (!isPdf) {
    return { text: "", method: "unsupported" };
  }

  const { extractText, getDocumentProxy } = await import("unpdf");
  const data = new Uint8Array(buf);
  const pdf = await getDocumentProxy(data);
  const result = await extractText(pdf, { mergePages: true });
  const text = Array.isArray(result.text)
    ? result.text.join("\n\n")
    : String(result.text || "");
  const pageCount =
    typeof result.totalPages === "number" ? result.totalPages : undefined;

  return {
    text: cleanExtractedText(text),
    pageCount,
    method: "pdf",
  };
}

export type ExtractedPageImage = {
  page: number;
  index: number;
  kind: "embedded" | "page-render";
  relUrl: string;
  absPath: string;
};

export async function extractPdfImagesToPublic(
  buf: Buffer,
  jobId: string,
  maxPages = 80
): Promise<ExtractedPageImage[]> {
  const { extractImages, getDocumentProxy, renderPageAsImage } = await import(
    "unpdf"
  );
  const data = new Uint8Array(buf);
  const pdf = await getDocumentProxy(data);
  const pageCount = Number(pdf.numPages) || 1;
  const outDir = path.join(
    process.cwd(),
    "uploads",
    "problems",
    jobId
  );
  fs.mkdirSync(outDir, { recursive: true });

  const results: ExtractedPageImage[] = [];
  const pages = Math.min(pageCount, maxPages);
  const canvasImport = async () => import("@napi-rs/canvas");

  for (let page = 1; page <= pages; page++) {
    try {
      const images = await extractImages(pdf, page);
      if (images?.length) {
        for (let i = 0; i < images.length; i++) {
          const img = images[i];
          if (img.width < 48 || img.height < 48) continue;
          const fileName = `p${page}-e${i + 1}.png`;
          const absPath = path.join(outDir, fileName);
          writeRawImagePng(img, absPath);
          results.push({
            page,
            index: i + 1,
            kind: "embedded",
            relUrl: `/api/secure-image?path=problems/${jobId}/${fileName}`,
            absPath,
          });
        }
      }
    } catch {
      // ignore
    }

    try {
      const ab = await renderPageAsImage(pdf, page, {
        canvasImport,
        scale: 1.75,
      });
      const fileName = `p${page}-full.png`;
      const absPath = path.join(outDir, fileName);
      fs.writeFileSync(absPath, Buffer.from(ab));
      results.push({
        page,
        index: 100 + page,
        kind: "page-render",
        relUrl: `/api/secure-image?path=problems/${jobId}/${fileName}`,
        absPath,
      });
    } catch (e) {
      console.error(`Page render failed p${page}:`, e);
    }
  }

  return results;
}

/**
 * Copy job-level image files into a problem-specific folder and return new URLs.
 */
export function copyImagesToProblemFolder(
  problemId: string,
  urls: string[]
): string[] {
  if (!urls?.length) return [];
  const destDir = path.join(
    process.cwd(),
    "uploads",
    "problems",
    problemId
  );
  fs.mkdirSync(destDir, { recursive: true });
  const out: string[] = [];
  for (const url of urls) {
    try {
      // url like /api/secure-image?path=problems/jobId/file.png or legacy /uploads/problems/jobId/file.png
      const pathMatch = url.match(/path=(.+)$/);
      const legacyMatch = url.match(/\/uploads\/problems\/(.+)/);
      const rel = pathMatch ? pathMatch[1] : (legacyMatch ? legacyMatch[0].replace(/^\//, "") : "");
      if (!rel) {
        out.push(url);
        continue;
      }
      const from = path.join(process.cwd(), "uploads", rel.replace(/^uploads[\\/]/, ""));
      if (!fs.existsSync(from)) {
        // still keep original if already under this problem id
        if (url.includes(`/problems/${problemId}/`)) out.push(url);
        continue;
      }
      const base = path.basename(from);
      const dest = path.join(destDir, base);
      if (path.resolve(from) !== path.resolve(dest)) {
        fs.copyFileSync(from, dest);
      }
      out.push(`/api/secure-image?path=problems/${problemId}/${base}`);
    } catch {
      out.push(url);
    }
  }
  return [...new Set(out)];
}

function writeRawImagePng(
  img: {
    data: Uint8ClampedArray | Uint8Array;
    width: number;
    height: number;
    channels: 1 | 3 | 4;
  },
  absPath: string
) {
  const png = new PNG({ width: img.width, height: img.height });
  const src = img.data;
  const ch = img.channels;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const si = (y * img.width + x) * ch;
      const di = (y * img.width + x) << 2;
      if (ch === 1) {
        const v = src[si] ?? 0;
        png.data[di] = v;
        png.data[di + 1] = v;
        png.data[di + 2] = v;
        png.data[di + 3] = 255;
      } else if (ch === 3) {
        png.data[di] = src[si] ?? 0;
        png.data[di + 1] = src[si + 1] ?? 0;
        png.data[di + 2] = src[si + 2] ?? 0;
        png.data[di + 3] = 255;
      } else {
        png.data[di] = src[si] ?? 0;
        png.data[di + 1] = src[si + 1] ?? 0;
        png.data[di + 2] = src[si + 2] ?? 0;
        png.data[di + 3] = src[si + 3] ?? 255;
      }
    }
  }
  fs.writeFileSync(absPath, PNG.sync.write(png));
}

/**
 * Aggressive image linking for import drafts.
 */
export function mapImagesToDrafts(
  drafts: Array<{
    images?: { page?: number; figureIndex?: number; figureHint?: string }[];
    imageUrls?: string[];
    stemGroupId?: string;
    promptMd?: string;
    sharedStemMd?: string;
    sourceNumbers?: string;
    topic?: string;
  }>,
  extracted: ExtractedPageImage[],
  opts?: { contest?: string; totalProblems?: number }
): void {
  if (!extracted.length || !drafts.length) return;

  const byPage = new Map<number, ExtractedPageImage[]>();
  for (const e of extracted) {
    const list = byPage.get(e.page) || [];
    list.push(e);
    byPage.set(e.page, list);
  }
  const maxPage = Math.max(...extracted.map((e) => e.page), 1);
  const pageRenders = extracted.filter((e) => e.kind === "page-render");
  const total = opts?.totalProblems || drafts.length;

  const embeddedOn = (page: number) =>
    (byPage.get(page) || []).filter((x) => x.kind === "embedded");
  const pageRender = (page: number) =>
    (byPage.get(page) || []).find((x) => x.kind === "page-render");

  const groupUrls = new Map<string, string[]>();
  void pageRenders; // no longer used for blanket page-spread attachment

  for (const d of drafts) {
    const urls: string[] = [];
    const blob = `${d.sharedStemMd || ""}\n${d.promptMd || ""}`;
    // Strong figure language only — never topic-alone, never bare "below/above"
    // (word problems / tables often say "in the table below").
    const needsFigure = promptClearlyNeedsFigure(blob);

    // Explicit Grok image refs with a page/figure index
    for (const ref of d.images || []) {
      if (
        !ref ||
        (ref.page == null &&
          ref.figureIndex == null &&
          !String(ref.figureHint || "").trim())
      ) {
        continue;
      }
      let page = ref.page;
      if (page == null && d.sourceNumbers) {
        page = guessPageFromSource(d.sourceNumbers, maxPage, total) ?? undefined;
      }
      if (page == null) continue;
      const emb = embeddedOn(page);
      if (ref.figureIndex != null && emb.length) {
        const hit = emb.find((p) => p.index === ref.figureIndex) || emb[0];
        if (hit) urls.push(hit.relUrl);
      } else if (emb.length) {
        for (const p of emb.slice(0, 2)) urls.push(p.relUrl);
      } else {
        // Page raster only when no embedded drawing exists for that page
        const full = pageRender(page);
        if (full) urls.push(full.relUrl);
      }
    }

    // Heuristic only when the stem clearly needs a figure
    if (!urls.length && needsFigure) {
      const guessed =
        guessPageFromSource(d.sourceNumbers, maxPage, total) ||
        guessPageFromSource(String(drafts.indexOf(d) + 1), maxPage, total);
      if (guessed) {
        const emb = embeddedOn(guessed);
        for (const p of emb.slice(0, 2)) urls.push(p.relUrl);
        if (!emb.length) {
          const full = pageRender(guessed);
          if (full) urls.push(full.relUrl);
        }
      }
    }

    d.imageUrls = [...new Set([...(d.imageUrls || []), ...urls])];

    const gid = (d.stemGroupId || "").trim();
    // Only share images across stem groups when THIS item itself needs a figure
    if (gid && needsFigure && d.imageUrls.length) {
      const prev = groupUrls.get(gid) || [];
      groupUrls.set(gid, [...new Set([...prev, ...d.imageUrls])]);
    }
  }

  for (const d of drafts) {
    const gid = (d.stemGroupId || "").trim();
    if (!gid || !groupUrls.has(gid)) continue;
    if (!promptClearlyNeedsFigure(`${d.sharedStemMd || ""}\n${d.promptMd || ""}`)) {
      continue;
    }
    d.imageUrls = [
      ...new Set([...(d.imageUrls || []), ...groupUrls.get(gid)!]),
    ];
  }
}

/** True only when the prompt likely requires a diagram from the packet. */
export function promptClearlyNeedsFigure(text: string): boolean {
  const blob = (text || "").toLowerCase();
  if (!blob.trim()) return false;
  // Explicit figure language
  if (
    /figure\s*\d|see (the )?figure|as shown|shown (in|below|above|to the)|diagram|coordinate graph|graph of\s*\\?triangle|use the (coordinate )?graph|labeled problems?\s*\d|\[see figure/i.test(
      blob
    )
  ) {
    return true;
  }
  // Geometric constructions that almost always have a drawing in contest math
  if (
    /\btriangle\s+[a-z]{3}\b/.test(blob) &&
    /vertices|points?\s+[a-z]\(|coordinate|grid|plotted/i.test(blob)
  ) {
    return true;
  }
  if (
    /circle with center|chord\s*\\?overline|diameter\s*\\?overline|parallel to chord/i.test(
      blob
    )
  ) {
    return true;
  }
  // Region between curves / bounded region with named f,g graphs
  if (/region bounded|graph of\s*\$?y\s*=\s*f|graphs of\s*\$?y\s*=/i.test(blob)) {
    return true;
  }
  return false;
}

function parseNum(sourceNumbers?: string): number {
  const m = String(sourceNumbers || "").match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

function guessPageFromSource(
  sourceNumbers: string | undefined,
  maxPage: number,
  totalProblems = 60
): number | null {
  const n = parseNum(sourceNumbers);
  if (!n || maxPage < 1) return null;
  // Spread problems across content pages (skip pure cover if many pages)
  const contentPages = Math.max(1, maxPage);
  const perPage = Math.max(1, Math.ceil(totalProblems / contentPages));
  const page = Math.min(contentPages, Math.max(1, Math.ceil(n / perPage)));
  return page;
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
