import { test } from "node:test";
import assert from "node:assert/strict";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeKatex from "rehype-katex";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import { mathSanitizeSchema } from "./sanitize";

/**
 * Helper to process markdown through the same pipeline as MathText
 */
async function processMathMarkdown(input: string): Promise<string> {
  const result = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeKatex, { throwOnError: false, strict: false, output: "html" } as never)
    .use(rehypeSanitize, mathSanitizeSchema)
    .use(rehypeStringify)
    .process(input);
  return String(result);
}

test("sanitize: blocks script tags", async () => {
  const input = "Hello <script>alert('xss')</script> world";
  const output = await processMathMarkdown(input);
  assert.ok(!output.includes("<script>"), "Should strip script tags");
  assert.ok(!output.includes("alert"), "Should strip script content");
  assert.ok(output.includes("Hello"), "Should preserve safe text");
  assert.ok(output.includes("world"), "Should preserve safe text");
});

test("sanitize: blocks onclick and other event handlers", async () => {
  const input = '<img src="x" onerror="alert(1)" onclick="alert(2)"/>';
  const output = await processMathMarkdown(input);
  assert.ok(!output.includes("onerror"), "Should strip onerror");
  assert.ok(!output.includes("onclick"), "Should strip onclick");
  assert.ok(!output.includes("alert"), "Should strip event handler code");
});

test("sanitize: blocks iframe", async () => {
  const input = '<iframe src="https://evil.com"></iframe>';
  const output = await processMathMarkdown(input);
  assert.ok(!output.includes("<iframe"), "Should strip iframe tags");
  assert.ok(!output.includes("evil.com"), "Should strip iframe src");
});

test("sanitize: blocks form elements", async () => {
  const input = '<form action="/steal"><input name="password"/></form>';
  const output = await processMathMarkdown(input);
  assert.ok(!output.includes("<form"), "Should strip form tags");
  assert.ok(!output.includes('action="/steal"'), "Should strip form action");
  // Sanitized input is converted to disabled checkbox (safe)
  if (output.includes("<input")) {
    assert.ok(output.includes("disabled"), "Input should be disabled if present");
  }
});

test("sanitize: allows basic formatting", async () => {
  const input = "**bold** and *italic* and `code`";
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("<strong>"), "Should allow bold");
  assert.ok(output.includes("<em>"), "Should allow italic");
  assert.ok(output.includes("<code>"), "Should allow code");
});

test("sanitize: allows lists", async () => {
  const input = "- item 1\n- item 2";
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("<ul"), "Should allow unordered lists");
  assert.ok(output.includes("<li>"), "Should allow list items");
});

test("sanitize: allows tables", async () => {
  const input = "| A | B |\n|---|---|\n| 1 | 2 |";
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("<table"), "Should allow tables");
  assert.ok(output.includes("<tr>"), "Should allow table rows");
  assert.ok(output.includes("<td>"), "Should allow table cells");
});

test("sanitize: allows underline tag", async () => {
  const input = "<u>underlined</u>";
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("<u>"), "Should allow underline tag");
  assert.ok(output.includes("underlined"), "Should preserve underlined text");
});

test("sanitize: allows KaTeX inline math", async () => {
  const input = "The formula is $x^2 + y^2 = r^2$.";
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("katex"), "Should have KaTeX classes");
  // KaTeX renders math into spans with specific classes
  assert.ok(output.includes("<span"), "Should have span elements");
});

test("sanitize: allows KaTeX display math", async () => {
  const input = "$$\\int_0^\\infty e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}$$";
  const output = await processMathMarkdown(input);
  // Math should be rendered by KaTeX (may be inline or display depending on context)
  assert.ok(output.includes("katex"), "Should have KaTeX classes");
  assert.ok(output.includes("<span"), "Should have span elements");
  // Check that the integral symbol is rendered (not stripped as potential XSS)
  assert.ok(output.includes("∫") || output.includes("int"), "Should render integral");
});

test("sanitize: allows safe image sources", async () => {
  const input = '![Alt text](/uploads/problems/abc/image.png "Title")';
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("<img"), "Should allow img tags");
  assert.ok(output.includes("/uploads/problems/abc/image.png"), "Should allow relative paths");
  assert.ok(output.includes('alt="Alt text"'), "Should allow alt attribute");
});

test("sanitize: blocks javascript: protocol in links", async () => {
  const input = '[Click me](javascript:alert("xss"))';
  const output = await processMathMarkdown(input);
  assert.ok(!output.includes("javascript:"), "Should strip javascript: protocol");
  assert.ok(!output.includes("alert"), "Should strip JS code");
});

test("sanitize: allows http/https links", async () => {
  const input = "[Link](https://example.com)";
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("https://example.com"), "Should allow https links");
  assert.ok(output.includes("<a"), "Should create link tags");
});

test("sanitize: complex safe content with math and formatting", async () => {
  const input = `
## Solution

The **quadratic formula** is:

$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$

For this problem:
- Set $a=1$, $b=-5$, $c=6$
- Calculate: $x = \\frac{5 \\pm \\sqrt{25-24}}{2} = \\frac{5 \\pm 1}{2}$

Therefore $x = 3$ or $x = 2$.
`;
  const output = await processMathMarkdown(input);
  assert.ok(output.includes("quadratic formula"), "Should preserve text");
  assert.ok(output.includes("katex"), "Should render math");
  assert.ok(output.includes("<strong>"), "Should allow bold");
  assert.ok(output.includes("<ul") || output.includes("<li>"), "Should allow lists");
  assert.ok(!output.includes("<script>"), "Should not allow scripts");
});
