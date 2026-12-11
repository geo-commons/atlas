import { defineProject, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.mjs";
import { playwright } from "@vitest/browser-playwright";

export default mergeConfig(
  viteConfig,
  defineProject({
    cacheDir: "node_modules/.vite/atlas-browser",
    optimizeDeps: {
      entries: ["tests/browser/**/*.test.ts"],
      // Prebundle dependencies used when the browser test components compile.
      include: [
        "geostyler-openlayers-parser",
        "primevue/accordion",
        "primevue/accordioncontent",
        "primevue/accordionheader",
        "primevue/accordionpanel",
        "primevue/autocomplete",
        "primevue/button",
        "primevue/buttongroup",
        "primevue/column",
        "primevue/datatable",
        "primevue/datepicker",
        "primevue/dialog",
        "primevue/drawer",
        "primevue/inputnumber",
        "primevue/message",
        "primevue/multiselect",
        "primevue/paginator",
        "primevue/progressspinner",
        "primevue/select",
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
