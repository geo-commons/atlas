import { createPinia, setActivePinia } from "pinia";
import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import { createApp } from "vue";
import PrimeVue from "openvue/config";
import FilterPanel from "@/components/FilterPanel.vue";
import { useMapStore } from "@/stores/map_store";
import { EPanelFilterOperator } from "@/types/mapStore";
import { createLayer } from "../unit/factories/layer.factory";

it.each([2024, 0])("shows a numeric filter for %i as selected and lets the user deselect it", async (year) => {
  const layer = createLayer({ id: "schools", name: "schools", url: "http://localhost/geoserver/wfs" });
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useMapStore("filter-test");
  store.updateFiltersForLayer(layer.id, { year: { operator: EPanelFilterOperator.Equals, values: [year] } });
  vi.stubGlobal("fetch", async () => Response.json({ features: [{ properties: { year } }] }));

  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = createApp(FilterPanel, { mapId: "filter-test", layer, facets: ["year"] });
  app.use(pinia);
  app.use(PrimeVue);
  onTestFinished(() => {
    app.unmount();
    container.remove();
    vi.unstubAllGlobals();
  });
  app.mount(container);

  const option = page.getByRole("option", { name: String(year) });
  await expect.element(option).toHaveAttribute("aria-selected", "true");
  await option.click();
  await expect.element(option).toHaveAttribute("aria-selected", "false");
  expect(store.getFiltersForLayer(layer.id).year).toBeUndefined();
});
