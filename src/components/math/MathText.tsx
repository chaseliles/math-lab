"use client";

import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import "katex/dist/katex.min.css";
import { mathSanitizeSchema } from "@/lib/sanitize";
import {
  looksLikeMathInner,
  normalizeMathDelimiters,
  prepareReadableMath,
  wrapBareTexCommands,
} from "@/lib/math-normalize";

// Re-export pure helpers so existing imports from MathText keep working
export {
  looksLikeMathInner,
  normalizeMathDelimiters,
  prepareReadableMath,
  wrapBareTexCommands,
};

const mdComponents: Components = {
  // Toolbar inserts <u>…</u> for underline (not in base Markdown)
  u: ({ children }) => (
    <u className="underline decoration-2 underline-offset-2">{children}</u>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-lg border border-slate-200 shadow-sm">
      <table className="w-full min-w-[12rem] border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-slate-100 text-slate-800">{children}</thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-slate-100 bg-white">{children}</tbody>
  ),
  tr: ({ children }) => <tr className="even:bg-slate-50/80">{children}</tr>,
  th: ({ children }) => (
    <th className="border-b border-slate-200 px-3 py-2 font-semibold whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 tabular-nums text-slate-800 whitespace-nowrap">
      {children}
    </td>
  ),
};

export function MathText({
  children,
  className = "",
  variant = "light",
}: {
  children: string;
  className?: string;
  /** light = slate text; dark = light text for hero-style panels */
  variant?: "light" | "dark";
}) {
  const prose =
    variant === "dark"
      ? "prose prose-invert prose-sm max-w-none text-slate-100 [&_.katex]:text-slate-100 [&_.katex-display]:text-slate-100"
      : "prose prose-slate max-w-none [&_.katex]:text-inherit";

  const source = prepareReadableMath(children);

  return (
    <div className={`math-text ${prose} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeRaw,
          [rehypeKatex, { throwOnError: false, strict: false, output: "html" }],
          [rehypeSanitize, mathSanitizeSchema],
        ]}
        components={mdComponents}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
