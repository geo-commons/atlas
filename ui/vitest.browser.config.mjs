import { defineProject, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.mjs";
import { playwright } from "@vitest/browser-playwright";

export default mergeConfig(
  viteConfig,
  defineProject({
    optimizeDeps: {
      // Auto-imported Vue components are discovered after the initial dependency scan.
      // Pre-bundle them to prevent a browser reload while tests are running.
      include: [
        "openvue/accordion",
        "openvue/accordioncontent",
        "openvue/accordionheader",
        "openvue/accordionpanel",
        "openvue/button",
        "openvue/buttongroup",
        "openvue/column",
        "openvue/datatable",
        "openvue/dialog",
        "openvue/drawer",
        "openvue/message",
        "openvue/paginator",
        "openvue/progressspinner",
        "vue-tippy",
      ],
    },
    test: {
      name: "browser",
      include: ["tests/browser/**/*.{test,spec}.ts"],
      browser: {
        enabled: true,
        provider: playwright(),
        instances: [{ browser: "chromium", headless: true }],
      },
    },
  }),
);
