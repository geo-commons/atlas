import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useMapStore } from "@/stores/map_store";
import { EPanelFilterOperator } from "@/types/mapStore";
import { createLayer } from "../factories/layer.factory";

describe("layer visibility and filters", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it.each([false, true])("preserves filters when revealing a list result (time enabled: %s)", (timeEnabled) => {
    const store = useMapStore("list");
    const layer = createLayer({ is_visible: false, is_time_enabled: timeEnabled });
    store.setLayers([layer]);
    const filters = { year: { operator: EPanelFilterOperator.Equals, values: [2024] } };
    store.updateFiltersForLayer(layer.id, filters);

    store.toggleLayer({ selectedLayerId: layer.id, is_visible: true }, { preserveFilters: true });

    expect(store.layers[0].is_visible).toBe(true);
    expect(store.getFiltersForLayer(layer.id)).toEqual(filters);
    expect(store.selectedTimeSliderLayerId).toBe(timeEnabled ? layer.id : null);
  });

  it("still clears filters when toggling a layer normally", () => {
    const store = useMapStore("list");
    const layer = createLayer({ is_visible: false, is_time_enabled: false });
    store.setLayers([layer]);
    store.updateFiltersForLayer(layer.id, { year: { operator: EPanelFilterOperator.Equals, values: [2024] } });

    store.toggleLayer({ selectedLayerId: layer.id, is_visible: true });

    expect(store.getFiltersForLayer(layer.id)).toEqual({});
  });
});
