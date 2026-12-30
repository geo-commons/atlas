import { describe, expect, it } from "vitest";
import { normalizeUrlValue, unescapeHtmlValue } from "@/utils/rich-value";
import { renderHtmlTemplate } from "@/utils/template-renderer";

describe("RichValue", () => {
  it("reverses ampersand escaping once for template URLs", () => {
    expect(normalizeUrlValue("https://example.com/?q=a&amp;amp;b&amp;station=P490840", true)).toBe(
      "https://example.com/?q=a&amp;b&station=P490840",
    );
  });

  it("preserves literal entities in raw URLs", () => {
    const url = "https://example.com/?q=a&amp;b&station=P490840";
    expect(normalizeUrlValue(url)).toBe(url);
  });

  it("decodes HTML entities while preserving percent encoding", () => {
    expect(normalizeUrlValue("https://example.com/?q=%26%22&amp;text=&lt;&#34;&colon;", true)).toBe(
      'https://example.com/?q=%26%22&text=<":',
    );
  });

  it.each([
    'https://example.com/?q="quotes"&tag=<tag>&apostrophe=\u0027',
    "https://example.com/?q=&copy;&amp;&#34;&#x22;&NewLine;",
    String.raw`https://example.com/a\b?q=a%26b&station=P490840`,
    "{{ value }} {% include 'file' %}",
  ])("reverses template escaping exactly once (%s)", (value) => {
    expect(unescapeHtmlValue(renderHtmlTemplate("{{ value }}", { value }))).toBe(value);
  });

  it("normalizes spaces in URL values for href/src", () => {
    const normalizedUrl = normalizeUrlValue("https://example.com/some path/file name?q=hello world");

    expect(normalizedUrl).toBe("https://example.com/some%20path/file%20name?q=hello%20world");
  });

  it("leaves URLs without spaces unchanged", () => {
    const normalizedUrl = normalizeUrlValue("https://example.com/path?q=value");

    expect(normalizedUrl).toBe("https://example.com/path?q=value");
  });

  it("normalizes image URLs with spaces", () => {
    const normalizedUrl = normalizeUrlValue("https://example.com/images/my photo.jpg");

    expect(normalizedUrl).toBe("https://example.com/images/my%20photo.jpg");
  });

  it("returns empty string for non-string values", () => {
    expect(normalizeUrlValue(null)).toBe("");
    expect(normalizeUrlValue(123)).toBe("");
    expect(normalizeUrlValue({})).toBe("");
  });
});
