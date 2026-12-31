import MarkdownIt from "markdown-it";

const { unescapeAll } = new MarkdownIt().utils;

// Decode HTML entities once, preserving literal URL backslashes.
export const unescapeHtmlValue = (value: string): string =>
  value.replace(/&[a-z#0-9]+;/gi, (entity) => unescapeAll(entity));

export const normalizeUrlValue = (value: unknown, htmlEscaped = false): string => {
  if (typeof value !== "string") {
    return "";
  }

  const url = htmlEscaped ? unescapeHtmlValue(value) : value;
  return url.replaceAll(" ", "%20");
};
