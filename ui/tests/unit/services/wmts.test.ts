import WMTSTileGrid from "ol/tilegrid/WMTS";
import { expect, it } from "vitest";
import { getWmtsFeatureInfoUrl } from "@/services/wmts";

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
