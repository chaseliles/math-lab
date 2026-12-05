import { defaultSchema } from "rehype-sanitize";
import type { Options } from "rehype-sanitize";

/**
 * Sanitization schema for user/AI content that includes KaTeX math rendering.
 * 
 * Allows basic formatting (bold, italic, lists, tables) and KaTeX-rendered math,
 * while blocking dangerous HTML (script, iframe, form, etc.).
 */
export const mathSanitizeSchema: Options = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    // KaTeX creates <span class="katex"> and other math elements with specific classes
    span: [
      ...(defaultSchema.attributes?.span || []),
      ["className", "katex", "katex-display", "katex-mathml", "katex-html", 
       "mord", "minner", "mrel", "mop", "mopen", "mclose", "mpunct", 
       "mspace", "mbin", "accent", "strut", "base", "vlist", "vlist-t",
       "vlist-r", "vlist-s", "sizing", "reset-textstyle", "textstyle",
       "scriptstyle", "scriptscriptstyle", "pstrut", "mfrac", "frac-line",
       "msupsub", "vlist-t2", "textord"],
      "style", // KaTeX uses inline styles for precise positioning
      "aria-hidden",
    ],
    // KaTeX also uses semantic markup for accessibility
    annotation: [["encoding"]],
    semantics: [],
    math: [["xmlns"], ["display"]],
    mrow: [],
    mi: [["mathvariant"]],
    mn: [],
    mo: [],
    mtext: [],
    mspace: [["width"]],
    mfrac: [],
    msup: [],
    msub: [],
    msubsup: [],
    mover: [],
    munder: [],
    munderover: [],
    mtable: [],
    mtr: [],
    mtd: [["columnalign"]],
    // Allow underline tag that the markdown toolbar inserts
    u: [],
    // Allow images with src and alt
    img: [
      ["src"],
      ["alt"],
      ["title"],
      ["width"],
      ["height"],
      "className",
    ],
  },
  tagNames: [
    ...(defaultSchema.tagNames || []),
    "u",
    // KaTeX MathML elements
    "annotation",
    "semantics",
    "math",
    "mrow",
    "mi",
    "mn",
    "mo",
    "mtext",
    "mspace",
    "mfrac",
    "msup",
    "msub",
    "msubsup",
    "mover",
    "munder",
    "munderover",
    "mtable",
    "mtr",
    "mtd",
  ],
  // Strip protocols that could be dangerous
  protocols: {
    ...defaultSchema.protocols,
    src: ["http", "https", "data"], // data: for inline images, /uploads paths are relative
  },
};
