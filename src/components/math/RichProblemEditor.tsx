"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Node, mergeAttributes, type JSONContent } from "@tiptap/core";
import { Table, TableRow, TableCell, TableHeader } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import katex from "katex";

type MathAttrs = { latex: string; display: boolean };

function MathChip({
  node,
  updateAttributes,
  selected,
  editor,
}: {
  node: { attrs: MathAttrs };
  updateAttributes: (attrs: Partial<MathAttrs>) => void;
  selected: boolean;
  editor: { storage: { math?: { open?: (latex: string, apply: (latex: string) => void) => void } } };
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.innerHTML = katex.renderToString(node.attrs.latex || "\\,", {
        throwOnError: false,
        displayMode: node.attrs.display,
      });
    } catch {
      el.textContent = node.attrs.latex;
    }
  }, [node.attrs.latex, node.attrs.display]);

  return (
    <NodeViewWrapper
      as="span"
      className={`rich-math${selected ? " is-selected" : ""}`}
      title="Edit equation"
      onClick={() =>
        editor.storage.math?.open?.(node.attrs.latex, (latex) => updateAttributes({ latex }))
      }
    >
      <span ref={ref} />
    </NodeViewWrapper>
  );
}

const MathInline = Node.create({
  name: "math",
  group: "inline",
  inline: true,
  atom: true,
  addStorage() {
    return {
      open: null as null | ((latex: string, apply: (latex: string) => void) => void),
    };
  },
  addAttributes() {
    return {
      latex: { default: "" },
      display: { default: false },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-latex]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-latex": HTMLAttributes.latex })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(
      MathChip as unknown as Parameters<typeof ReactNodeViewRenderer>[0]
    );
  },
});

function inlineFrom(text: string): JSONContent[] {
  const out: JSONContent[] = [];
  const re = /(!\[[^\]]*\]\([^)]+\)|\$\$[\s\S]+?\$\$|\$(?![\d\s])[^$\n]+?\$|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ type: "text", text: text.slice(last, m.index) });
    const token = m[0];
    if (token.startsWith("![")) {
      const alt = token.match(/^!\[([^\]]*)\]/)?.[1] || "Image";
      const src = token.match(/\]\(([^)]+)\)/)?.[1] || "";
      out.push({ type: "image", attrs: { src, alt } });
    } else if (token.startsWith("$$")) {
      out.push({ type: "math", attrs: { latex: token.slice(2, -2), display: true } });
    } else if (token.startsWith("$")) {
      out.push({ type: "math", attrs: { latex: token.slice(1, -1), display: false } });
    } else if (token.startsWith("**")) {
      out.push({ type: "text", text: token.slice(2, -2), marks: [{ type: "bold" }] });
    } else {
      out.push({ type: "text", text: token.slice(1, -1), marks: [{ type: "italic" }] });
    }
    last = m.index + token.length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out.filter((n) => n.type !== "text" || n.text);
}

function markdownToDoc(md: string): JSONContent {
  const blocks = md.replace(/\r\n/g, "\n").split(/\n{2,}/).filter((b) => b.trim());
  const content: JSONContent[] = blocks.map((block) => {
    const lines = block.split("\n");
    const tableLines = lines.map((l) => l.trim()).filter((l) => l.startsWith("|"));
    if (tableLines.length >= 2 && tableLines.length === lines.filter((l) => l.trim()).length) {
      const split = (line: string) =>
        line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const sep = /^\|?\s*:?-{3,}/.test(tableLines[1] || "");
      const header = sep ? split(tableLines[0]) : null;
      const body = (sep ? tableLines.slice(2) : tableLines).map(split);
      const row = (cells: string[], head: boolean): JSONContent => ({
        type: "tableRow",
        content: cells.map((cell) => ({
          type: head ? "tableHeader" : "tableCell",
          content: [{ type: "paragraph", content: inlineFrom(cell) }],
        })),
      });
      return {
        type: "table",
        content: [...(header ? [row(header, true)] : []), ...body.map((r) => row(r, false))],
      };
    }
    if (lines.every((l) => !l.trim() || /^\s*[-*]\s+/.test(l))) {
      return {
        type: "bulletList",
        content: lines.filter((l) => l.trim()).map((l) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: inlineFrom(l.replace(/^\s*[-*]\s+/, "")) }],
        })),
      };
    }
    if (lines.every((l) => !l.trim() || /^\s*\d+\.\s+/.test(l))) {
      return {
        type: "orderedList",
        content: lines.filter((l) => l.trim()).map((l) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: inlineFrom(l.replace(/^\s*\d+\.\s+/, "")) }],
        })),
      };
    }
    return { type: "paragraph", content: inlineFrom(lines.join(" ")) };
  });
  if (!content.length) content.push({ type: "paragraph" });
  return { type: "doc", content };
}

function marks(node: JSONContent, text: string) {
  const types = new Set((node.marks || []).map((m) => m.type));
  if (types.has("bold")) text = `**${text}**`;
  if (types.has("italic")) text = `*${text}*`;
  return text;
}

function inlineToMd(nodes: JSONContent[] = []): string {
  return nodes
    .map((n): string => {
      if (n.type === "text") return marks(n, n.text || "");
      if (n.type === "image") {
        return `![${String(n.attrs?.alt || "Image")}](${String(n.attrs?.src || "")})`;
      }
      if (n.type === "math") {
        const latex = String(n.attrs?.latex || "");
        return n.attrs?.display ? `$$${latex}$$` : `$${latex}$`;
      }
      if (n.type === "hardBreak") return "\n";
      return inlineToMd(n.content);
    })
    .join("");
}

function docToMarkdown(doc: JSONContent) {
  const blocks = (doc.content || []).map((node) => {
    if (node.type === "table") {
      const rows = (node.content || []).map((row) =>
        (row.content || []).map((cell) =>
          inlineToMd(cell.content?.[0]?.content).replace(/\|/g, "\\|").replace(/\n/g, " ")
        )
      );
      if (!rows.length) return "";
      const width = Math.max(...rows.map((r) => r.length));
      const pad = (r: string[]) => [...r, ...Array(Math.max(0, width - r.length)).fill("")];
      const head = pad(rows[0]);
      const body = rows.slice(1).map(pad);
      return [
        `| ${head.join(" | ")} |`,
        `| ${head.map(() => "---").join(" | ")} |`,
        ...body.map((r) => `| ${r.join(" | ")} |`),
      ].join("\n");
    }
    if (node.type === "image") {
      return `![${String(node.attrs?.alt || "Image")}](${String(node.attrs?.src || "")})`;
    }
    if (node.type === "bulletList") {
      return (node.content || [])
        .map((li) => `- ${inlineToMd(li.content?.[0]?.content)}`)
        .join("\n");
    }
    if (node.type === "orderedList") {
      return (node.content || [])
        .map((li, i) => `${i + 1}. ${inlineToMd(li.content?.[0]?.content)}`)
        .join("\n");
    }
    return inlineToMd(node.content);
  });
  return blocks.join("\n\n").trim();
}

export function RichProblemEditor({
  name,
  value,
  onChange,
  label,
  hint,
  compact = false,
  problemId,
  onImage,
}: {
  name: string;
  value: string;
  onChange: (next: string) => void;
  label: string;
  hint?: string;
  compact?: boolean;
  problemId?: string;
  onImage?: (url: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLElement | null>(null);
  const [mathOpen, setMathOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const skip = useRef(false);
  const applyEdit = useRef<((latex: string) => void) | null>(null);
  const startLatex = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      MathInline,
      Image.configure({ inline: true, allowBase64: false }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: markdownToDoc(value),
    editorProps: {
      attributes: {
        class: compact ? "rich-editor-body is-compact" : "rich-editor-body",
        "aria-label": label,
      },
    },
    onUpdate: ({ editor: ed }) => {
      skip.current = true;
      onChange(docToMarkdown(ed.getJSON()));
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = docToMarkdown(editor.getJSON());
    if (current === value.trim()) return;
    if (skip.current) {
      skip.current = false;
      return;
    }
    editor.commands.setContent(markdownToDoc(value), { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    if (!editor) return;
    (editor.storage as unknown as { math: { open?: (latex: string, apply: (latex: string) => void) => void } }).math.open = (latex: string, apply: (latex: string) => void) => {
      applyEdit.current = apply;
      startLatex.current = latex;
      setReplacing(true);
      setMathOpen(true);
    };
  }, [editor]);

  useEffect(() => {
    if (!mathOpen || !host.current) return;
    let dead = false;
    const parent = host.current;
    Promise.all([import("mathlive"), import("mathlive/static.css")]).then((mod) => {
      if (dead || !parent) return;
      const mf = document.createElement("math-field") as HTMLElement & {
        value: string;
        mathVirtualKeyboardPolicy: string;
      };
      mf.value = startLatex.current;
      mf.mathVirtualKeyboardPolicy = "auto";
      mf.className = "rich-math-field";
      parent.replaceChildren(mf);
      field.current = mf;
      setReady(true);
      mf.focus();
      const keyboard = (mod[0] as { mathVirtualKeyboard?: { show: () => void } }).mathVirtualKeyboard;
      keyboard?.show();
    });
    return () => {
      dead = true;
      field.current = null;
      setReady(false);
    };
  }, [mathOpen]);

  function closeMath() {
    applyEdit.current = null;
    startLatex.current = "";
    setReplacing(false);
    setMathOpen(false);
  }

  function insertEquation() {
    const mf = field.current as { value?: string } | null;
    const latex = (mf?.value || "").trim();
    if (!latex) return;
    if (applyEdit.current) {
      applyEdit.current(latex);
      closeMath();
      return;
    }
    if (!editor) return;
    editor.chain().focus().insertContent({ type: "math", attrs: { latex, display: false } }).run();
    closeMath();
  }

  return (
    <div className="rich-editor">
      <div className="rich-editor-bar">
        <span className="question-canvas-label">{label}</span>
        {!compact && (
          <>
            <button type="button" onClick={() => editor?.chain().focus().toggleBold().run()}>Bold</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleItalic().run()}>Italic</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()}>List</button>
            <button type="button" onClick={() => editor?.chain().focus().toggleOrderedList().run()}>Numbered</button>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            applyEdit.current = null;
            startLatex.current = "";
            setReplacing(false);
            setMathOpen(true);
          }}
        >
          Equation
        </button>
        {problemId && (
          <button type="button" onClick={() => fileRef.current?.click()}>
            Image
          </button>
        )}
        {!compact && (
          <button
            type="button"
            onClick={() =>
              editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
          >
            Table
          </button>
        )}
        {editor?.isActive("table") && (
          <>
            <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()}>
              Add row
            </button>
            <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()}>
              Add column
            </button>
            <button type="button" onClick={() => editor.chain().focus().deleteRow().run()}>
              Delete row
            </button>
            <button type="button" onClick={() => editor.chain().focus().deleteTable().run()}>
              Delete table
            </button>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file || !problemId || !editor) return;
            const body = new FormData();
            body.set("file", file);
            const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
            const res = await fetch(`${base}/api/problems/${problemId}/image`, {
              method: "POST",
              body,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.url) return;
            editor.chain().focus().setImage({ src: data.url, alt: "Image" }).run();
            onImage?.(data.url);
          }}
        />
      </div>
      {hint ? <p className="question-canvas-hint">{hint}</p> : null}
      {mathOpen && (
        <div className="rich-math-panel">
          <p className="question-canvas-hint">Build the equation. The keyboard is the math, not a code box.</p>
          <div ref={host} />
          <div className="question-equation-actions">
            <button type="button" className="lab-pill lab-pill-solid" disabled={!ready} onClick={insertEquation}>
              {replacing ? "Update equation" : "Insert equation"}
            </button>
            <button type="button" className="lab-pill lab-pill-ghost" onClick={closeMath}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <EditorContent editor={editor} />
      <textarea name={name} value={value} readOnly hidden />
    </div>
  );
}
