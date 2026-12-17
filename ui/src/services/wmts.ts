import type { Coordinate } from "ol/coordinate";
import WMTSCapabilities from "ol/format/WMTSCapabilities";
import type WMTSTileGrid from "ol/tilegrid/WMTS";
import { parse } from "ol/xml";
import type { ILayer } from "@/types/layer";

/**
 * Loads the WMTS service document as XML.
 *
 * @remarks
 * Keep other query parameters, such as a service's access key. WMTS parameter names
 * can use upper or lower case.
 *
 * @param serviceUrl - The URL of the WMTS service.
 * @param requestOptions - Fetch options such as access headers and an abort signal.
 * @returns The XML document, also used to read older legend formats.
 */
export const fetchWmtsCapabilitiesDocument = async (
  serviceUrl: string,
  requestOptions?: RequestInit,
): Promise<Document> => {
  const url = new URL(serviceUrl, globalThis.location?.href);
  for (const name of [...url.searchParams.keys()]) {
    if (["SERVICE", "REQUEST"].includes(name.toUpperCase())) {
      url.searchParams.delete(name);
    }
  }
  url.searchParams.set("SERVICE", "WMTS");
  url.searchParams.set("REQUEST", "GetCapabilities");

  const response = await fetch(url, requestOptions);
  if (!response.ok) {
    throw new Error(`Could not load WMTS capabilities (${response.status})`);
  }
  return parse(await response.text());
};

/**
 * Reads the layers and tile grids offered by a WMTS service.
 *
 * @param serviceUrl - The URL of the WMTS service.
 * @param requestOptions - Fetch options such as access headers and an abort signal.
 */
export const fetchWmtsCapabilities = async (serviceUrl: string, requestOptions?: RequestInit) =>
  new WMTSCapabilities().read(await fetchWmtsCapabilitiesDocument(serviceUrl, requestOptions));

/**
 * Builds a WMTS GetFeatureInfo URL for a point inside a tile.
 *
 * @param layer - The WMTS layer and its service URL.
 * @param tileGrid - The tile grid from the service capabilities.
 * @param matrixSet - The matrix set used to draw the layer.
 * @param style - The style used to draw the layer.
 * @param coordinate - The clicked point in the grid's projection.
 * @param resolution - The map resolution at the clicked point.
 * @param infoFormat - The response format to ask for.
 * @returns The URL, or `null` if the tile is outside the range given by the service.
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
