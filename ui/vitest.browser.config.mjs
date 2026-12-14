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
        "primevue/accordion",
        "primevue/accordioncontent",
        "primevue/accordionheader",
        "primevue/accordionpanel",
        "primevue/button",
        "primevue/buttongroup",
        "primevue/column",
        "primevue/datatable",
        "primevue/dialog",
        "primevue/drawer",
        "primevue/message",
        "primevue/paginator",
        "primevue/progressspinner",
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
