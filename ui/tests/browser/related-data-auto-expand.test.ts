import { expect, it, onTestFinished, vi } from "vitest";
import { createApp, nextTick } from "vue";
import { createPinia } from "pinia";
import FeatureInfo from "@/components/FeatureInfo.vue";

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
