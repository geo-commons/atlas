import type { Coordinate } from "ol/coordinate";
import type WMTSTileGrid from "ol/tilegrid/WMTS";
import { ELayerTypes, type ILayer } from "@/types/layer";

/** Checks if an imagery source can return details for a point on the map. */
export const supportsImageryFeatureInfo = (type: ELayerTypes): boolean => {
  return type === ELayerTypes.WMS || type === ELayerTypes.WMS_WFS || type === ELayerTypes.WMTS;
};

/**
 * Builds a WMTS GetFeatureInfo request for a coordinate inside a tile.
 * @param layer - The WMTS layer and its service URL.
 * @param tileGrid - The tile grid from the service capabilities.
 * @param matrixSet - The matrix set used to draw the layer.
 * @param style - The style used to draw the layer.
 * @param coordinate - The clicked point in the grid's projection.
 * @param resolution - The map resolution at the clicked point.
 * @param infoFormat - The response format agreed with the service.
 * @returns The feature info URL, or null if the point is outside the tile grid.
 */
export const getWmtsFeatureInfoUrl = (
  layer: Pick<ILayer, "url" | "name">,
  tileGrid: WMTSTileGrid,
  matrixSet: string,
  style: string,
  coordinate: Coordinate,
  resolution: number,
  infoFormat: string,
): URL | null => {
  const tile = tileGrid.getTileCoordForCoordAndResolution(coordinate, resolution);
  const [zoom, column, row] = tile;
  const range = tileGrid.getFullTileRange(zoom);
  if (range && !range.containsXY(column, row)) {
    return null;
  }

  const [left, , , top] = tileGrid.getTileCoordExtent(tile);
  const tileResolution = tileGrid.getResolution(zoom);
  const url = new URL(layer.url);
  url.search = new URLSearchParams({
    SERVICE: "WMTS",
    VERSION: "1.0.0",
    REQUEST: "GetFeatureInfo",
    LAYER: layer.name,
    STYLE: style,
    TileMatrixSet: matrixSet,
    TileMatrix: tileGrid.getMatrixId(zoom),
    TileCol: String(column),
    TileRow: String(row),
    I: String(Math.floor((coordinate[0] - left) / tileResolution)),
    J: String(Math.floor((top - coordinate[1]) / tileResolution)),
    INFOFORMAT: infoFormat,
    FEATURE_COUNT: "20",
  }).toString();
  return url;
};
