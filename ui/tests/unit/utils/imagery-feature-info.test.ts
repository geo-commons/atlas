import { describe, expect, it } from "vitest";
import WMTSTileGrid from "ol/tilegrid/WMTS";
import { ELayerTypes } from "@/types/layer";
import { getWmtsFeatureInfoUrl, supportsImageryFeatureInfo } from "@/utils/imagery-feature-info";
import { getFeatureCenterCoordinates } from "@/utils/geometry-helpers";

describe("imagery details", () => {
  it("only offers imagery details for sources that have GetFeatureInfo", () => {
    expect(Object.values(ELayerTypes).filter(supportsImageryFeatureInfo)).toEqual([
      ELayerTypes.WMS,
      ELayerTypes.WMS_WFS,
      ELayerTypes.WMTS,
    ]);
  });

  const layer = { url: "https://example.com/wmts", name: "Parcels" };
  const tileGrid = new WMTSTileGrid({
    origin: [0, 1024],
    tileSize: [128, 256],
    resolutions: [4, 2, 1],
    matrixIds: ["general", "street", "detail"],
    sizes: [
      [2, 1],
      [4, 2],
      [8, 4],
    ],
  });

  it("uses the advertised matrix label and the tile's resolution for WMTS pixels", () => {
    const url = getWmtsFeatureInfoUrl(layer, tileGrid, "WebMercator", "default", [530, 700], 2.2, "application/json");

    expect(Object.fromEntries(url!.searchParams)).toMatchObject({
      REQUEST: "GetFeatureInfo",
      LAYER: "Parcels",
      STYLE: "default",
      TileMatrixSet: "WebMercator",
      TileMatrix: "street",
      TileCol: "2",
      TileRow: "0",
      I: "9",
      J: "162",
      INFOFORMAT: "application/json",
    });
  });

  it("skips a WMTS request outside the grid", () => {
    expect(getWmtsFeatureInfoUrl(layer, tileGrid, "WebMercator", "default", [-5, 700], 2, "text/html")).toBeNull();
  });

  it("reads a feature in the declared coordinate system before finding its center", () => {
    const feature = {
      type: "Feature",
      crs: { type: "name", properties: { name: "EPSG:3857" } },
      geometry: { type: "Point", coordinates: [556597.453966, 8399737.889818] },
    };
    const center = getFeatureCenterCoordinates(feature, { featureProjection: "EPSG:4326" });
    expect(center[0]).toBeCloseTo(5);
    expect(center[1]).toBeCloseTo(60);
  });
});
