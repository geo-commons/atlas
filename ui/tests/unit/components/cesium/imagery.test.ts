import { Resource, UrlTemplateImageryProvider, WebMapServiceImageryProvider } from "cesium";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ELayerTypes } from "@/types/layer";
import { createImageryProvider, supportsGlobeImagery } from "@/components/MapRenderer/renderers/Cesium/imagery";
import { createLayer } from "../../factories/layer.factory";

afterEach(() => vi.restoreAllMocks());

describe("3D imagery sources", () => {
  it.each([ELayerTypes.WMS, ELayerTypes.WMS_WFS, ELayerTypes.WMTS])("accepts %s as a ground layer", (source_type) => {
    expect(supportsGlobeImagery(createLayer({ source_type }))).toBe(true);
  });

  it.each([
    { source_type: ELayerTypes.WFS },
    { source_type: ELayerTypes.TILES_3D },
    { source_type: ELayerTypes.XYZ, projection: "EPSG:28992" },
    { source: { authenticate: true } },
    { url: "" },
  ])("skips a source that cannot be shown as imagery (%j)", async (overrides) => {
    const layer = createLayer(overrides);
    expect(supportsGlobeImagery(layer)).toBe(false);
    await expect(createImageryProvider(layer, new AbortController().signal)).resolves.toBeUndefined();
  });

  it("loads transparent parcel tiles in Web Mercator with the chosen style and filters", async () => {
    const fetchImage = vi.spyOn(Resource.prototype, "fetchImage").mockReturnValue(undefined);
    const layer = createLayer({
      source_type: ELayerTypes.WMS,
      url: "https://example.com/wms?service=WMS&request=GetCapabilities",
      name: "Perceel",
      server_style: "standaard:perceel",
      projection: "EPSG:28992",
    });
    const provider = await createImageryProvider(layer, new AbortController().signal, {
      filter: "<Filter/>",
      time: "2024-01-01",
    });
    expect(provider).toBeInstanceOf(WebMapServiceImageryProvider);
    provider?.requestImage(3, 5, 6);

    expect(fetchImage).toHaveBeenCalledOnce();
    const [imageResource] = fetchImage.mock.contexts as Resource[];
    expect(imageResource.queryParameters).toMatchObject({
      request: "GetMap",
      layers: "Perceel",
      styles: "standaard:perceel",
      format: "image/png",
      transparent: true,
      srs: "EPSG:3857",
      filter: "<Filter/>",
      time: "2024-01-01",
    });
  });

  it("loads XYZ imagery from its Web Mercator tile URL", async () => {
    const fetchImage = vi.spyOn(Resource.prototype, "fetchImage").mockReturnValue(undefined);
    const layer = createLayer({
      source_type: ELayerTypes.XYZ,
      projection: "EPSG:3857",
      url: "https://example.com/tiles/{z}/{x}/{y}.png",
    });
    const provider = await createImageryProvider(layer, new AbortController().signal);
    expect(provider).toBeInstanceOf(UrlTemplateImageryProvider);
    provider?.requestImage(3, 5, 6);

    const [imageResource] = fetchImage.mock.contexts as Resource[];
    expect(imageResource.url).toBe("https://example.com/tiles/6/3/5.png");
  });
});
