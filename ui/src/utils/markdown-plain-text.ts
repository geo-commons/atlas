import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({ linkify: true });

/** Extract searchable text from an inline Markdown template, including link labels and image descriptions. */
export const markdownToPlainText = (source: string | null | undefined): string => {
  if (!source) return "";

  const env = {};
  const [inline] = markdown.parseInline(source, env);
  return markdown.renderer
    .renderInlineAsText(inline.children ?? [], markdown.options, env)
    .replace(/\s+/g, " ")
    .trim();
};
