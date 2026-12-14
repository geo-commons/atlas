import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import { createApp, nextTick, reactive } from "vue";
import { createPinia } from "pinia";
import { useGlobalStore } from "@/stores";
import FeatureInfo from "@/components/FeatureInfo.vue";
import PointInfoPanel from "@/components/PointInfoPanel.vue";

it.each(["legacy", "table"])("signals related %s data only after an object is found", async (source) => {
  const onRelatedDataFound = vi.fn();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = createApp(
    { ...FeatureInfo, render: () => null },
    {
      layer: {
        id: 1,
        source_type: "test",
        linked_data: source === "legacy" ? [{ source_key: "code" }] : [],
        related_tables: source === "table" ? [{ id: 1 }] : [],
      },
      mapId: `related-data-${source}`,
      config: { features: { oldLinkedDataAndTemplate: true, newTables: true } },
      onRelatedDataFound,
    },
  );
  app.use(createPinia());
  const instance = app.mount(container) as unknown as {
    features: { properties: Record<string, string> }[];
  };
  onTestFinished(() => {
    app.unmount();
    container.remove();
  });

  await nextTick();
  expect(onRelatedDataFound).not.toHaveBeenCalled();
  instance.features = [{ properties: { code: "H17001" } }];
  await nextTick();
  expect(onRelatedDataFound).toHaveBeenCalledOnce();
  instance.features = [];
  await nextTick();
  expect(onRelatedDataFound).toHaveBeenCalledOnce();
});

it("auto-expands only on wide screens and respects manual collapse until the marker moves", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const onExpandedInfoPanel = vi.fn();
  const props = reactive({ position: { marker: [1, 2] }, showPanel: true, mapId: "auto-expand", onExpandedInfoPanel });
  const app = createApp(PointInfoPanel, props);
  app.use(createPinia());
  app.directive("tippy", {});
  useGlobalStore().setSearchQuery({ coordinates: "1, 2" });
  const panel = app.mount(container) as unknown as { onRelatedDataFound: () => void };
  onTestFinished(() => {
    app.unmount();
    container.remove();
  });

  await page.viewport(1024, 800);
  panel.onRelatedDataFound();
  await nextTick();
  expect(onExpandedInfoPanel).not.toHaveBeenCalled();

  await page.viewport(1280, 800);
  const collapse = page.getByRole("button", { name: "Verklein paneel" });
  panel.onRelatedDataFound();
  await expect.element(collapse).toBeVisible();

  // Collapse at a new location before its feature data arrives.
  props.position.marker = [3, 4];
  await nextTick();
  await collapse.click();

  props.position.marker = [3, 4];
  await nextTick();
  panel.onRelatedDataFound();
  await nextTick();
  await expect.element(page.getByRole("button", { name: "Vergroot paneel" })).toBeVisible();

  props.position.marker = [1, 2];
  await nextTick();
  props.position.marker = [3, 4];
  await nextTick();
  panel.onRelatedDataFound();
  await expect.element(collapse).toBeVisible();
  await page.getByRole("button", { name: "Sluit paneel" }).click();
  expect(onExpandedInfoPanel).toHaveBeenLastCalledWith(false);
});
