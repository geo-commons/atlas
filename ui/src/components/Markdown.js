import { defineComponent } from "vue";
import MarkdownIt from "markdown-it";
import { h } from "vue";
import { normalizeUrlValue, unescapeHtmlValue } from "@/utils/rich-value";

const Markdown = defineComponent({
  name: "VueMarkdown",
  props: {
    htmlEscaped: Boolean,
    source: {
      required: false,
      type: String,
      default: function () {
        return "";
      },
    },
    options: {
      required: false,
      type: Object,
      default: function () {
        return { linkify: true };
      },
    },
    inline: {
      required: false,
      type: Boolean,
      default: function () {
        return true;
      },
    },
  },
  data() {
    return {
      md: null,
    };
  },
  computed: {
    content() {
      const src = this.source;

      if (this.inline) {
        return this.md?.renderInline(src);
      }

      return this.md?.render(src);
    },
  },
  created() {
    this.md = new MarkdownIt(this.options);

    const defaultRender =
      this.md.renderer.rules.link_open ||
      function (tokens, idx, options, env, self) {
        return self.renderToken(tokens, idx, options);
      };

    this.md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
      // Undo template HTML escaping once for automatically detected links.
      // Explicit Markdown links already decode entities during parsing.
      if (this.htmlEscaped && ["linkify", "autolink"].includes(tokens[idx].markup)) {
        const href = this.md.normalizeLink(normalizeUrlValue(tokens[idx].attrGet("href"), true));
        tokens[idx].attrSet("href", this.md.validateLink(href) ? href : "");
        tokens[idx + 1].content = unescapeHtmlValue(tokens[idx + 1].content);
      }

      // If you are sure other plugins can't add `target` - drop check below
      var aIndex = tokens[idx].attrIndex("target");

      var hrefIndex = tokens[idx].attrIndex("href");

      // only open target _blank for external links
      if (hrefIndex >= 0 && tokens[idx].attrs[hrefIndex][1].startsWith("http")) {
        if (aIndex < 0) {
          tokens[idx].attrPush(["target", "_blank"]); // add new attribute
        } else {
          tokens[idx].attrs[aIndex][1] = "_blank"; // replace value of existing attr
        }
      }

      // pass token to default renderer.
      return defaultRender(tokens, idx, options, env, self);
    };
  },
  render() {
    return h("div", {
      innerHTML: this.content,
    });
  },
});

export default Markdown;
