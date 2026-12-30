import { describe, expect, it } from "vitest";
import { markdownToPlainText } from "@/utils/markdown-plain-text";
import { renderHtmlTemplate } from "@/utils/template-renderer";

describe("markdownToPlainText", () => {
  it("returns the visible text of inline Markdown", () => {
    expect(markdownToPlainText("**School** Amsterdam")).toBe("School Amsterdam");
    expect(markdownToPlainText("[Atlas](https://example.com)")).toBe("Atlas");
  });

  it("keeps escaped template values readable", () => {
    const rendered = renderHtmlTemplate("{{ name }}", { name: "A & B <C>" });

    expect(markdownToPlainText(rendered)).toBe("A & B <C>");
  });

  it("preserves inline code, image descriptions and spaces between lines", () => {
    expect(markdownToPlainText("![School](logo.png)  \n`A1` &amp; **B2**")).toBe("School A1 & B2");
  });

  it("returns an empty string for missing input", () => {
    expect(markdownToPlainText("")).toBe("");
    expect(markdownToPlainText(null)).toBe("");
  });
});
