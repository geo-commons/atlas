import { DOMImplementation, XMLSerializer } from "@xmldom/xmldom";
import { ImageryLayerCollection, UrlTemplateImageryProvider, type CesiumWidget } from "cesium";
import { effectScope, nextTick, reactive, ref, shallowReactive, shallowRef } from "vue";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type { ILayer } from "@/types/layer";
import { ELayerFilterSource, EPanelFilterOperator, ETimeSliderDisplayMode } from "@/types/mapStore";
import { createImageryProvider } from "@/components/MapRenderer/renderers/Cesium/imagery";
import { useGlobeImagery } from "@/components/MapRenderer/renderers/Cesium/useGlobeImagery";
import { createLayer } from "../../factories/layer.factory";
import { createMapStore } from "../../factories/mapStore.factory";

vi.mock("@/components/MapRenderer/renderers/Cesium/imagery", () => ({ createImageryProvider: vi.fn() }));

/** Makes a real Cesium provider without sending a tile request. */
const makeProvider = (layer: ILayer) => new UrlTemplateImageryProvider({ url: `${layer.url}/{z}/{x}/{y}.png` });

beforeEach(() => {
  vi.mocked(createImageryProvider).mockReset();
  vi.mocked(createImageryProvider).mockImplementation(async (layer) => makeProvider(layer));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Gives the composable a Cesium layer collection without starting a WebGL scene. */
const setupImagery = (initialLayers: ILayer[]) => {
  const imageryLayers = new ImageryLayerCollection();
  const scene = { requestRender: vi.fn() };
  const widget = shallowRef<CesiumWidget | undefined>({
    imageryLayers,
    scene,
    isDestroyed: () => false,
  } as unknown as CesiumWidget);
  const layers = ref(initialLayers);
  const mapStore = shallowReactive(createMapStore({ layerFilters: reactive({}) }));
  const scope = effectScope();
  const messages = scope.run(() => useGlobeImagery(widget, () => layers.value, mapStore))!;

  onTestFinished(() => {
    scope.stop();
    imageryLayers.destroy();
  });
  return { layers, imageryLayers, mapStore, messages, scene, scope };
};

describe("3D ground layers", () => {
  it("keeps the base below overlays and changes opacity and order without loading new providers", async () => {
    const base = createLayer({ id: "base", is_base: true });
    const parcels = createLayer({ id: "parcels" });
    const roads = createLayer({ id: "roads" });
    const { layers, imageryLayers, scene } = setupImagery([base, parcels, roads]);
    await vi.waitFor(() => expect(imageryLayers.length).toBe(3));
    const baseImagery = imageryLayers.get(0);
    const parcelsImagery = imageryLayers.get(1);
    const roadsImagery = imageryLayers.get(2);

    layers.value.splice(1, 2, roads, { ...parcels, opacity: 0.4 });
    await nextTick();

    expect(imageryLayers.get(0)).toBe(baseImagery);
    expect(imageryLayers.get(1)).toBe(roadsImagery);
    expect(imageryLayers.get(2)).toBe(parcelsImagery);
    expect(parcelsImagery.alpha).toBe(0.4);
    expect(createImageryProvider).toHaveBeenCalledTimes(3);
    expect(scene.requestRender).toHaveBeenCalled();

    layers.value.splice(2, 1);
    await nextTick();
    expect(imageryLayers.length).toBe(2);
    expect(parcelsImagery.isDestroyed()).toBe(true);
  });

  it("adds a slow base below layers that are already loaded", async () => {
    const base = createLayer({ id: "base", is_base: true });
    const parcels = createLayer({ id: "parcels" });
    const baseProvider = makeProvider(base);
    const pendingBase = Promise.withResolvers<typeof baseProvider>();
    vi.mocked(createImageryProvider).mockReturnValueOnce(pendingBase.promise);
    const { imageryLayers } = setupImagery([base, parcels]);
    await vi.waitFor(() => expect(imageryLayers.length).toBe(1));
    const parcelsImagery = imageryLayers.get(0);

    pendingBase.resolve(baseProvider);
    await vi.waitFor(() => expect(imageryLayers.length).toBe(2));
    expect(imageryLayers.get(0).imageryProvider).toBe(baseProvider);
    expect(imageryLayers.get(1)).toBe(parcelsImagery);
  });

  it("ignores a slow provider after its layer is removed and clears the scene on exit", async () => {
    const overlay = createLayer({ id: "parcels" });
    const provider = makeProvider(overlay);
    const pendingOverlay = Promise.withResolvers<typeof provider>();
    vi.mocked(createImageryProvider).mockReturnValueOnce(pendingOverlay.promise);
    const { layers, imageryLayers, scope } = setupImagery([overlay]);
    const [, signal] = vi.mocked(createImageryProvider).mock.calls[0];

    layers.value = [];
    await nextTick();
    expect(signal.aborted).toBe(true);
    pendingOverlay.resolve(provider);
    await pendingOverlay.promise;
    expect(imageryLayers.length).toBe(0);

    layers.value = [overlay];
    await vi.waitFor(() => expect(imageryLayers.length).toBe(1));
    scope.stop();
    expect(imageryLayers.length).toBe(0);
  });

  it("keeps the other imagery on screen if one layer fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createImageryProvider).mockRejectedValueOnce(new Error("Service is down"));
    const roads = createLayer({ id: "roads", title: "Wegen" });
    const { imageryLayers, layers, messages } = setupImagery([createLayer({ title: "Percelen" }), roads]);

    await vi.waitFor(() => expect(imageryLayers.length).toBe(1));
    expect(messages.value.map(({ message }) => message)).toEqual(["Percelen kon niet worden geladen."]);
    imageryLayers.get(0).imageryProvider.errorEvent.raiseEvent();
    expect(messages.value.map(({ message }) => message)).toContain("Een deel van Wegen kon niet worden geladen.");

    layers.value = [];
    await nextTick();
    expect(messages.value).toEqual([]);
  });

  it("updates WMS imagery when a filter or date changes", async () => {
    vi.stubGlobal("document", new DOMImplementation().createDocument(null, "document", null));
    vi.stubGlobal("XMLSerializer", XMLSerializer);
    const overlay = createLayer({ id: "parcels" });
    const { imageryLayers, mapStore } = setupImagery([overlay]);
    await vi.waitFor(() => expect(imageryLayers.length).toBe(1));
    const unfilteredImagery = imageryLayers.get(0);

    mapStore.layerFilters.parcels = {
      source: ELayerFilterSource.Panel,
      filters: { usage: { operator: EPanelFilterOperator.Equals, values: ["housing"], type: "string" } },
      searchProperties: [],
      searchValue: "",
      legendFilters: [],
    };
    mapStore.selectedTimeSliderLayerId = overlay.id;
    mapStore.timeSliderDisplayMode = ETimeSliderDisplayMode.ReferenceDate;
    await vi.waitFor(() => expect(imageryLayers.length).toBe(1));

    expect(unfilteredImagery.isDestroyed()).toBe(true);
    expect(createImageryProvider).toHaveBeenCalledTimes(2);
    expect(createImageryProvider).toHaveBeenLastCalledWith(overlay, expect.any(AbortSignal), {
      filter: expect.stringContaining("<Literal>housing</Literal>"),
      time: "2024-01-01T00:00:00.000Z",
    });
  });
});
