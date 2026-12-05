/**
 * xAI Files API — upload PDFs for Grok document search (like chat file attach).
 * Docs: https://docs.x.ai/developers/files
 */

const BASE = () => (process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(/\/$/, "");

function apiKey() {
  const k = process.env.XAI_API_KEY;
  if (!k) throw new Error("XAI_API_KEY is not set");
  return k;
}

export type XaiUploadedFile = {
  id: string;
  filename?: string;
  bytes?: number;
};

/** Upload a buffer as a private file for chat attachment (auto-expires in 24h). */
export async function uploadXaiFile(
  buf: Buffer,
  fileName: string,
  opts?: { expiresAfterSec?: number }
): Promise<XaiUploadedFile> {
  const form = new FormData();
  // expires_after MUST come before file
  form.append("expires_after", String(opts?.expiresAfterSec ?? 86400));
  form.append("purpose", "assistants");
  form.append(
    "file",
    new Blob([new Uint8Array(buf)], {
      type: fileName.toLowerCase().endsWith(".pdf")
        ? "application/pdf"
        : "application/octet-stream",
    }),
    fileName
  );

  const res = await fetch(`${BASE()}/files`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`xAI file upload failed (${res.status}): ${errText.slice(0, 400)}`);
  }

  const data = (await res.json()) as { id: string; filename?: string; bytes?: number };
  if (!data.id) throw new Error("xAI file upload returned no id");
  return { id: data.id, filename: data.filename, bytes: data.bytes };
}

export async function deleteXaiFile(fileId: string): Promise<void> {
  try {
    await fetch(`${BASE()}/files/${fileId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${apiKey()}` },
    });
  } catch {
    // non-fatal cleanup
  }
}

/**
 * Chat with an attached file via Responses API (agentic document search).
 * Returns the final assistant text.
 */
export async function chatWithXaiFile(opts: {
  fileId: string;
  model?: string;
  systemText: string;
  userText: string;
}): Promise<string> {
  const model = opts.model || process.env.XAI_MODEL || "grok-4.5";
  // Responses API: put instructions + query in user content with file attachment
  // (agentic document search activates automatically for input_file)
  const res = await fetch(`${BASE()}/responses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `${opts.systemText}\n\n---\n\n${opts.userText}`,
            },
            { type: "input_file", file_id: opts.fileId },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`xAI responses failed (${res.status}): ${errText.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    output?: Array<{
      content?: Array<{ type?: string; text?: string }>;
      type?: string;
    }>;
    output_text?: string;
  };

  // Prefer convenience field if present
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  // Walk output items for output_text content
  const chunks: string[] = [];
  for (const item of data.output || []) {
    for (const c of item.content || []) {
      if (
        (c.type === "output_text" || c.type === "text") &&
        typeof c.text === "string"
      ) {
        chunks.push(c.text);
      }
    }
  }
  const joined = chunks.join("\n").trim();
  if (!joined) {
    throw new Error("xAI returned empty response for file chat");
  }
  return joined;
}
