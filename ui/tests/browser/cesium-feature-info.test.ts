import { Cartesian3, Cartographic, CesiumTerrainProvider, CustomHeightmapTerrainProvider, Scene } from "cesium";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import VectorLayer from "ol/layer/Vector";
import Map from "ol/Map";
import { toLonLat } from "ol/proj";
import { Circle, Fill } from "ol/style";
import View from "ol/View";
import { createPinia, type Pinia } from "pinia";
import { createApp, h, nextTick, ref, shallowRef, type VNode } from "vue";
import PrimeVue from "primevue/config";
import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import ToastService from "primevue/toastservice";
import DataPanel from "@/components/DataPanel.vue";
import FeatureInfo from "@/components/FeatureInfo.vue";
import { CesiumMap } from "@/components/MapRenderer/renderers/Cesium/ol-cesium";
import OlWfsLayer from "@/components/MapRenderer/renderers/OpenLayers/components/OlWfsLayer.vue";
import { SELECTION_STYLE } from "@/components/MapRenderer/renderers/OpenLayers/selection-style";
import PointInfoPanel from "@/components/PointInfoPanel.vue";
import { useGlobalStore } from "@/stores";
import { useMapStore } from "@/stores/map_store";
import { EComplexDataDisplay } from "@/types/ConfigType";
import { ELayerTypes } from "@/types/layer";
import type { IGlobeFeature } from "@/types/map";
import { register } from "ol/proj/proj4";
import { getDefinitions } from "@/utils/projections";
import { createLayer } from "../unit/factories/layer.factory";

/** Mounts a panel with the same app services Atlas uses for feature details. */
const mountPanel = (render: () => VNode, pinia: Pinia, map?: Map) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = createApp({ render });
  app.use(pinia).use(PrimeVue).use(ToastService).directive("tippy", {});
  if (map) {
    app.provide("map", map);
  }
  app.mount(container);
  onTestFinished(() => {
    app.unmount();
    container.remove();
  });
};

it("uses the 2D selection style and preserves WFS details while zooming over terrain", async () => {
  register(getDefinitions());
  const center = [155000, 463000];
  const [longitude, latitude] = toLonLat(center, "EPSG:28992");
  const layer = createLayer({ id: "streetlights", source_type: ELayerTypes.WFS, is_time_enabled: false });
  const streetlight = new Feature({ geometry: new Point(center), identifier: "Lamp 1234" });
  const terrain = new CustomHeightmapTerrainProvider({
    width: 16,
    height: 16,
    callback: () => new Float32Array(256).fill(50),
  });
  vi.spyOn(CesiumTerrainProvider, "fromUrl").mockResolvedValue(terrain as unknown as CesiumTerrainProvider);
  const render = vi.spyOn(Scene.prototype, "render");
  const target = document.createElement("div");
  target.style.cssText = "width: 400px; height: 350px;";
  document.body.appendChild(target);
  const view = new View({ projection: "EPSG:28992", center, zoom: 16 });
  const map = new Map({ target, view, controls: [] });
  const visible = ref(false);
  const show3d = ref(false);
  const selectedFeatures = shallowRef<Feature[]>([]);
  const controller = new CesiumMap({
    map,
    onPick: ({ wfsFeature }) => {
      selectedFeatures.value = wfsFeature ? [wfsFeature] : [];
    },
  });
  onTestFinished(() => {
    controller.destroy();
    map.dispose();
    target.remove();
    vi.restoreAllMocks();
  });
  const config = { features: {}, style: { complex_data_display: EComplexDataDisplay.POPUP } };
  const pinia = createPinia();
  useGlobalStore(pinia).setInitialState({ config });
  useMapStore("globe-wfs").setLayers([layer]);
  mountPanel(
    () =>
      h("div", [
        h(OlWfsLayer, {
          id: layer.id,
          mapId: "globe-wfs",
          name: layer.name,
          url: layer.url,
          isVisible: visible.value,
          isSelectable: true,
          show3d: show3d.value,
          selectedFeatures: selectedFeatures.value,
        }),
        h(FeatureInfo, {
          layer,
          mapId: "globe-wfs",
          config,
          atlasFeatures: {},
          isOpen: true,
          selectedFeatures: selectedFeatures.value,
        }),
      ]),
    pinia,
    map,
  );
  await vi.waitFor(() => expect(map.getAllLayers()).toHaveLength(1));
  const source = (map.getAllLayers()[0] as VectorLayer).getSource()!;
  source.setLoader(() => {});
  streetlight.setId("streetlight.1");
  source.addFeature(streetlight);
  visible.value = true;
  // Prime the same point style cache OpenLayers uses before switching to 3D.
  const circle = new Circle({ radius: 10, fill: new Fill({ color: "blue" }) });
  await vi.waitFor(() => expect(circle.getImage(1)).toBeInstanceOf(ImageBitmap));
  expect(await controller.setEnabled(true)).toBe(true);
  show3d.value = true;
  await vi.waitFor(() => expect(render).toHaveBeenCalled());
  const scene = render.mock.contexts[0] as Scene;
  const findSymbol = (width: number) =>
    vi.waitFor(
      () => {
        const height = scene.globe.getHeight(Cartographic.fromDegrees(longitude, latitude));
        expect(height).toBeCloseTo(50, -1);
        const pixel = scene.cartesianToCanvasCoordinates(Cartesian3.fromDegrees(longitude, latitude, height))!;
        const hit = scene.pick(pixel)?.primitive;
        expect(hit?.olFeature).toBe(streetlight);
        expect(hit.width).toBe(width);
        return pixel;
      },
      { timeout: 5000 },
    );
  const canvas = page.elementLocator(scene.canvas);
  const [normalWidth] = circle.getImageSize();
  const [selectedWidth] = SELECTION_STYLE.getImage()!.getImageSize();
  await canvas.click({ position: await findSymbol(normalWidth) });
  await findSymbol(selectedWidth);
  await expect.element(page.getByText("Lamp 1234", { exact: true })).toBeVisible();
  await expect.element(page.getByText(/cesium\s*options/i)).not.toBeInTheDocument();

  view.setZoom(20);
  controller.syncCameraFromView();
  await findSymbol(selectedWidth);
  await expect.element(page.getByText("Lamp 1234", { exact: true })).toBeVisible();
  await canvas.click({ position: { x: 40, y: 40 } });
  await findSymbol(normalWidth);
  await expect.element(page.getByText("Lamp 1234", { exact: true })).not.toBeInTheDocument();
});

it("shows a clicked 3D object and refreshes the ground layers at the clicked point", async () => {
  register(getDefinitions());
  const pending = Promise.withResolvers<Response>();
  const fetchInfo = vi
    .fn<typeof fetch>()
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(
      Response.json({ features: [{ type: "Feature", id: "parcel.2", properties: { number: "New parcel" } }] }),
    );
  const browserFetch = window.fetch.bind(window);
  const fetchSpy = vi.spyOn(window, "fetch").mockImplementation((input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, window.location.href);
    return url.hostname === "example.com" ? fetchInfo(input, options) : browserFetch(input, options);
  });
  const config = { features: {}, style: { complex_data_display: EComplexDataDisplay.POPUP } };
  const wmsLayer = {
    ...createLayer({ id: "parcels", title: "Parcels", server_style: "parcel-border" }),
    templated_properties: {},
    related_tables: [],
  };
  const tilesetLayer = createLayer({
    id: "bag-3d",
    title: "3DBAG",
    source_type: ELayerTypes.TILES_3D,
    url: "https://example.com/tileset.json",
  });
  const position = ref({ center: [125000, 500000], marker: [125000, 500000], zoom: 16 });
  const tilesetFeature = ref<IGlobeFeature>({ layer: tilesetLayer, properties: { identificatie: "0363100012345678" } });
  const pinia = createPinia();
  useGlobalStore(pinia).setInitialState({ config });
  useMapStore("globe-test").setLayers([wmsLayer, tilesetLayer]);
  mountPanel(
    () =>
      h(PointInfoPanel, {
        mapId: "globe-test",
        showPanel: true,
        config,
        features: {},
        position: position.value,
        tilesetFeature: tilesetFeature.value,
      }),
    pinia,
  );
  onTestFinished(() => fetchSpy.mockRestore());

  await vi.waitFor(() => expect(fetchInfo).toHaveBeenCalledOnce());
  const [firstUrl, options] = fetchInfo.mock.calls[0];
  const firstQuery = new URL(String(firstUrl)).searchParams;
  expect(firstQuery.get("REQUEST")).toBe("GetFeatureInfo");
  expect(firstQuery.get("CRS")).toBe("EPSG:28992");
  await expect.element(page.getByText("3DBAG", { exact: true })).toBeVisible();
  await expect.element(page.getByText("0363100012345678", { exact: true })).toBeVisible();

  position.value = { center: [125500, 500500], marker: [125500, 500500], zoom: 16 };
  await expect.element(page.getByText("New parcel", { exact: true })).toBeVisible();
  expect(options?.signal?.aborted).toBe(true);
  expect(fetchInfo).toHaveBeenCalledTimes(2);
  expect(new URL(String(fetchInfo.mock.calls[1][0])).searchParams.get("BBOX")).not.toBe(firstQuery.get("BBOX"));

  pending.resolve(Response.json({ features: [{ id: "parcel.1", properties: { number: "Old parcel" } }] }));
  await pending.promise;
  await nextTick();
  await expect.element(page.getByText("New parcel", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Old parcel", { exact: true })).not.toBeInTheDocument();
});

it("lists the layers supplied by the view and sends the selected row to the map with its coordinate system", async () => {
  const parcel = {
    type: "Feature",
    id: "parcel.1",
    geometry: { type: "Point", coordinates: [5, 52.5] },
    properties: { number: "Parcel number 12" },
  };
  const crs = { type: "name", properties: { name: "EPSG:4326" } };
  const browserFetch = window.fetch.bind(window);
  const fetchSpy = vi.spyOn(window, "fetch").mockImplementation(async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, window.location.href);
    if (url.hostname !== "example.com") {
      return browserFetch(input, options);
    }
    if (url.searchParams.get("request") === "DescribeFeatureType") {
      return new Response(`<schema xmlns="http://www.w3.org/2001/XMLSchema">
        <complexType name="parcelsType"><sequence><element name="number" type="string" /></sequence></complexType>
      </schema>`);
    }
    return Response.json({ features: [parcel], crs, numberMatched: 1 });
  });

  const panelLayer = {
    ...createLayer({ name: "test:parcels", title: "Parcel imagery", is_time_enabled: false }),
    display_properties: ["number"],
  };
  const wfsOnly = createLayer({ id: "wfs-only", title: "Streetlights", source_type: ELayerTypes.WFS });
  const onShowFeatureOnMap = vi.fn();
  const config = { features: {}, style: { complex_data_display: EComplexDataDisplay.POPUP } };
  const pinia = createPinia();
  useGlobalStore(pinia).setInitialState({ config });
  useMapStore("globe-data").setLayers([panelLayer, wfsOnly]);
  mountPanel(
    () =>
      h(DataPanel, {
        mapId: "globe-data",
        layers: [panelLayer],
        showDataPanel: true,
        onShowFeatureOnMap,
      }),
    pinia,
  );
  onTestFinished(() => fetchSpy.mockRestore());

  const panel = page.getByTestId("data-panel");
  await expect.element(panel.getByText("Streetlights")).not.toBeInTheDocument();
  await panel.getByRole("button", { name: "Parcel imagery" }).click();
  await expect.element(panel.getByText("Parcel number 12")).toBeVisible();
  await panel.getByRole("button", { name: "Bekijk op kaart" }).click();
  expect(onShowFeatureOnMap).toHaveBeenCalledWith({ ...parcel, crs }, panelLayer);
});
