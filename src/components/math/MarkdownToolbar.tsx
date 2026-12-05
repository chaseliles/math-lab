"use client";

import type { RefObject } from "react";

type Props = {
  /** Textarea to format (must be controlled or have its value updated via onChange) */
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (next: string) => void;
  className?: string;
};

type Action = {
  label: string;
  title: string;
  run: (
    value: string,
    start: number,
    end: number
  ) => { next: string; selectStart: number; selectEnd: number };
};

function wrap(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string,
  placeholder = "text"
) {
  const selected = value.slice(start, end);
  const body = selected || placeholder;
  const next =
    value.slice(0, start) + before + body + after + value.slice(end);
  const selectStart = start + before.length;
  const selectEnd = selectStart + body.length;
  return { next, selectStart, selectEnd };
}

function insertBlock(
  value: string,
  start: number,
  end: number,
  block: string
) {
  const before = value.slice(0, start);
  const after = value.slice(end);
  let prefix = before;
  let suffix = after;
  if (prefix && !prefix.endsWith("\n\n")) {
    prefix = prefix.replace(/\n?$/, "\n\n");
  }
  if (suffix && !suffix.startsWith("\n")) {
    suffix = "\n" + suffix;
  }
  const next = prefix + block + suffix;
  const selectStart = prefix.length;
  const selectEnd = selectStart + block.length;
  return { next, selectStart, selectEnd };
}

const ACTIONS: Action[] = [
  {
    label: "B",
    title: "Bold",
    run: (v, s, e) => wrap(v, s, e, "**", "**", "bold"),
  },
  {
    label: "I",
    title: "Italic",
    run: (v, s, e) => wrap(v, s, e, "*", "*", "italic"),
  },
  {
    label: "U",
    title: "Underline",
    run: (v, s, e) => wrap(v, s, e, "<u>", "</u>", "underline"),
  },
  {
    label: "S",
    title: "Strikethrough",
    run: (v, s, e) => wrap(v, s, e, "~~", "~~", "strike"),
  },
  {
    label: "H2",
    title: "Heading",
    run: (v, s, e) => {
      const lineStart = v.lastIndexOf("\n", s - 1) + 1;
      const lineEndIdx = v.indexOf("\n", e);
      const lineEnd = lineEndIdx === -1 ? v.length : lineEndIdx;
      const line = v.slice(lineStart, lineEnd);
      const stripped = line.replace(/^#{1,6}\s*/, "");
      const headed = `## ${stripped || "Heading"}`;
      const next = v.slice(0, lineStart) + headed + v.slice(lineEnd);
      return {
        next,
        selectStart: lineStart + 3,
        selectEnd: lineStart + headed.length,
      };
    },
  },
  {
    label: "• List",
    title: "Bullet list",
    run: (v, s, e) => {
      const selected = v.slice(s, e);
      if (selected.includes("\n")) {
        const block = selected
          .split("\n")
          .map((l) => (l.trim() ? `- ${l.replace(/^[-*+]\s+/, "")}` : l))
          .join("\n");
        const next = v.slice(0, s) + block + v.slice(e);
        return { next, selectStart: s, selectEnd: s + block.length };
      }
      return wrap(v, s, e, "- ", "", "item");
    },
  },
  {
    label: "1. List",
    title: "Numbered list",
    run: (v, s, e) => {
      const selected = v.slice(s, e);
      if (selected.includes("\n")) {
        const lines = selected.split("\n");
        let n = 1;
        const block = lines
          .map((l) => {
            if (!l.trim()) return l;
            const t = l.replace(/^\d+\.\s+/, "");
            return `${n++}. ${t}`;
          })
          .join("\n");
        const next = v.slice(0, s) + block + v.slice(e);
        return { next, selectStart: s, selectEnd: s + block.length };
      }
      return wrap(v, s, e, "1. ", "", "item");
    },
  },
  {
    label: "Link",
    title: "Link",
    run: (v, s, e) => {
      const selected = v.slice(s, e) || "label";
      const insert = `[${selected}](https://)`;
      const next = v.slice(0, s) + insert + v.slice(e);
      const urlStart = s + selected.length + 3;
      return {
        next,
        selectStart: urlStart,
        selectEnd: urlStart + "https://".length,
      };
    },
  },
  {
    label: "Code",
    title: "Inline code",
    run: (v, s, e) => wrap(v, s, e, "`", "`", "code"),
  },
  {
    label: "Table",
    title: "Insert table",
    run: (v, s, e) =>
      insertBlock(
        v,
        s,
        e,
        `| Column A | Column B | Column C |\n|----------|----------|----------|\n| cell | cell | cell |\n| cell | cell | cell |`
      ),
  },
  {
    label: "Math",
    title: "Inline LaTeX math",
    run: (v, s, e) => wrap(v, s, e, "$", "$", "x^2"),
  },
  {
    label: "Quote",
    title: "Block quote",
    run: (v, s, e) => {
      const selected = v.slice(s, e);
      if (selected.includes("\n") || selected) {
        const block = (selected || "quote")
          .split("\n")
          .map((l) => `> ${l.replace(/^>\s?/, "")}`)
          .join("\n");
        const next = v.slice(0, s) + block + v.slice(e);
        return { next, selectStart: s, selectEnd: s + block.length };
      }
      return wrap(v, s, e, "> ", "", "quote");
    },
  },
  {
    label: "—",
    title: "Horizontal rule",
    run: (v, s, e) => insertBlock(v, s, e, "---"),
  },
];

export function MarkdownToolbar({
  textareaRef,
  value,
  onChange,
  className = "",
}: Props) {
  function apply(action: Action) {
    const ta = textareaRef.current;
    const start = ta?.selectionStart ?? value.length;
    const end = ta?.selectionEnd ?? value.length;
    const { next, selectStart, selectEnd } = action.run(value, start, end);
    onChange(next);
    // Restore selection after React re-render
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(selectStart, selectEnd);
    });
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-slate-200 bg-slate-50 px-2 py-1.5 ${className}`}
      role="toolbar"
      aria-label="Markdown formatting"
    >
      {ACTIONS.map((a) => (
        <button
          key={a.title}
          type="button"
          title={a.title}
          onMouseDown={(e) => {
            // Keep textarea selection when clicking toolbar
            e.preventDefault();
          }}
          onClick={() => apply(a)}
          className={`btn-live rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800 ${
            a.label === "B"
              ? "font-bold"
              : a.label === "I"
                ? "italic"
                : a.label === "U"
                  ? "underline"
                  : a.label === "S"
                    ? "line-through"
                    : ""
          }`}
        >
          {a.label}
        </button>
      ))}
      <span className="ml-auto hidden text-[10px] text-slate-400 sm:inline">
        Markdown · select text then format
      </span>
    </div>
  );
}
