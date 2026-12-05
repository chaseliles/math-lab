"use client";

import { useEffect, useRef, useState } from "react";
import katex from "katex";

const SYMBOLS: { label: string; insert: string }[] = [
  { label: "a/b", insert: "\\frac{a}{b}" },
  { label: "√", insert: "\\sqrt{x}" },
  { label: "x²", insert: "^{2}" },
  { label: "xₙ", insert: "_{n}" },
  { label: "π", insert: "\\pi" },
  { label: "θ", insert: "\\theta" },
  { label: "×", insert: "\\times" },
  { label: "÷", insert: "\\div" },
  { label: "±", insert: "\\pm" },
  { label: "≤", insert: "\\leq" },
  { label: "≥", insert: "\\geq" },
  { label: "≠", insert: "\\neq" },
  { label: "∞", insert: "\\infty" },
  { label: "°", insert: "^\\circ" },
];

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inlineHtml(text: string) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(.+?)\*/g, "$1<em>$2</em>");
}

function mathSpan(latex: string, display: boolean) {
  let html = "";
  try {
    html = katex.renderToString(latex, {
      throwOnError: false,
      displayMode: display,
    });
  } catch {
    html = escapeHtml(latex);
  }
  return `<span data-latex="${escapeHtml(latex)}" data-display="${display ? "1" : "0"}" contenteditable="false" class="q-math">${html}</span>`;
}

function markdownToHtml(md: string) {
  const chunks: string[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\$(?![\d\s])([^$\n]+?)\$/g
  let last = 0;
  let m: RegExpExecArray | null;
  const textBits: { kind: "text" | "math"; value: string; display?: boolean }[] = [];
  while ((m = re.exec(md))) {
    if (m.index > last) textBits.push({ kind: "text", value: md.slice(last, m.index) });
    if (m[1] != null) textBits.push({ kind: "math", value: m[1], display: true });
    else textBits.push({ kind: "math", value: m[2], display: false });
    last = m.index + m[0].length;
  }
  if (last < md.length) textBits.push({ kind: "text", value: md.slice(last) });

  const htmlBits = textBits.map((bit) =>
    bit.kind === "math" ? mathSpan(bit.value, !!bit.display) : inlineHtml(bit.value)
  );
  const joined = htmlBits.join("");
  const paragraphs = joined.split(/\n{2,}/);
  return paragraphs
    .map((p) => {
      const lines = p.split("\n");
      if (lines.every((l) => /^(\s*)(- |\d+\. )/.test(l) || !l.trim())) {
        const items = lines
          .filter((l) => l.trim())
          .map((l) => `<li>${l.replace(/^(\s*)(- |\d+\. )/, "")}</li>`)
          .join("");
        const ordered = lines.some((l) => /^\s*\d+\. /.test(l));
        return ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`;
      }
      return `<p>${lines.join("<br>")}</p>`;
    })
    .join("");
}

function inlineText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent || "";
  if (!(node instanceof HTMLElement)) return "";
  if (node.dataset.latex != null) {
    const latex = node.dataset.latex;
    return node.dataset.display === "1" ? `$$${latex}$$` : `$${latex}$`;
  }
  const inner = [...node.childNodes].map(inlineText).join("");
  const tag = node.tagName;
  if (tag === "STRONG" || tag === "B") return `**${inner}**`;
  if (tag === "EM" || tag === "I") return `*${inner}*`;
  if (tag === "BR") return "\n";
  return inner;
}

function htmlToMarkdown(root: HTMLElement) {
  const blocks: string[] = [];
  for (const node of [...root.childNodes]) {
    if (!(node instanceof HTMLElement)) {
      const t = node.textContent || "";
      if (t) blocks.push(t);
      continue;
    }
    if (node.tagName === "UL" || node.tagName === "OL") {
      const items = [...node.children].filter((el) => el.tagName === "LI");
      blocks.push(
        items
          .map((li, i) =>
            node.tagName === "OL" ? `${i + 1}. ${inlineText(li)}` : `- ${inlineText(li)}`
          )
          .join("\n")
      );
    } else {
      blocks.push(inlineText(node));
    }
  }
  return blocks.join("\n\n").replace(/\u00a0/g, " ").trim();
}

export function QuestionCanvas({
  name,
  value,
  onChange,
  label,
  hint,
}: {
  name: string;
  value: string;
  onChange: (next: string) => void;
  label: string;
  hint?: string;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  const [equation, setEquation] = useState<string | null>(null);
  const [display, setDisplay] = useState(false);

  useEffect(() => {
    const el = surface.current;
    if (!el || focused.current) return;
    if (htmlToMarkdown(el) === value.trim()) return;
    el.innerHTML = value.trim() ? markdownToHtml(value) : "<p><br></p>";
  }, [value]);

  function sync() {
    const el = surface.current;
    if (!el) return;
    onChange(htmlToMarkdown(el));
  }

  function apply(command: string) {
    surface.current?.focus();
    document.execCommand(command);
    sync();
  }

  function insertEquation() {
    const el = surface.current;
    if (!el || equation == null || !equation.trim()) return;
    el.focus();
    const span = document.createElement("span");
    span.dataset.latex = equation.trim();
    span.dataset.display = display ? "1" : "0";
    span.contentEditable = "false";
    span.className = "q-math";
    try {
      span.innerHTML = katex.renderToString(equation.trim(), {
        throwOnError: false,
        displayMode: display,
      });
    } catch {
      span.textContent = equation.trim();
    }
    const sel = window.getSelection();
    if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(span);
      range.setStartAfter(span);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      el.appendChild(span);
    }
    setEquation(null);
    sync();
  }

  let preview = "";
  if (equation != null && equation.trim()) {
    try {
      preview = katex.renderToString(equation, {
        throwOnError: false,
        displayMode: display,
      });
    } catch {
      preview = "";
    }
  }

  return (
    <div className="question-canvas">
      <div className="question-canvas-bar">
        <span className="question-canvas-label">{label}</span>
        <button type="button" onClick={() => apply("bold")}>Bold</button>
        <button type="button" onClick={() => apply("italic")}>Italic</button>
        <button type="button" onClick={() => apply("insertUnorderedList")}>List</button>
        <button
          type="button"
          onClick={() => {
            setEquation("");
            setDisplay(false);
          }}
        >
          Equation
        </button>
      </div>
      {hint ? <p className="question-canvas-hint">{hint}</p> : null}
      {equation != null && (
        <div className="question-equation">
          <div
            className="question-equation-preview"
            dangerouslySetInnerHTML={{
              __html: preview || "<span>The equation shows here.</span>",
            }}
          />
          <input
            value={equation}
            onChange={(e) => setEquation(e.target.value)}
            placeholder="Type the equation, or use a symbol"
            aria-label="Equation"
          />
          <div className="question-equation-symbols">
            {SYMBOLS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setEquation((v) => (v || "") + s.insert)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <label className="question-equation-display">
            <input
              type="checkbox"
              checked={display}
              onChange={(e) => setDisplay(e.target.checked)}
            />
            On its own line
          </label>
          <div className="question-equation-actions">
            <button type="button" className="lab-pill lab-pill-solid" onClick={insertEquation}>
              Insert equation
            </button>
            <button type="button" className="lab-pill lab-pill-ghost" onClick={() => setEquation(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <div
        ref={surface}
        className="question-canvas-surface"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        suppressContentEditableWarning
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          sync();
        }}
        onInput={sync}
      />
      <textarea name={name} value={value} readOnly hidden />
    </div>
  );
}
