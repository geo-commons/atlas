import { ELayerTypes, type ILayer } from "@/types/layer";
import { layerRequiresAuthentication } from "@/utils/auth";
import WMTSCapabilities from "ol/format/WMTSCapabilities";
import { get as getProjection, transformExtent } from "ol/proj";
import { toSize } from "ol/size";
import { optionsFromCapabilities } from "ol/source/WMTS";

export interface IWmsImageryParameters {
  filter?: string;
  time?: string;
}

/**
 * Checks if Cesium can try to open this layer as map images.
 * @param layer - The Atlas layer to check.
 * @returns Whether the layer has a supported source. WMTS also needs a Web Mercator tile grid.
 */
export const supportsGlobeImagery = (layer: ILayer): boolean => {
  if (!layer.url || layerRequiresAuthentication(layer)) {
    return false;
  }

  switch (layer.source_type) {
    case ELayerTypes.WMS:
    case ELayerTypes.WMS_WFS:
    case ELayerTypes.WMTS:
      return true;
    case ELayerTypes.XYZ:
      return layer.projection === "EPSG:3857";
    default:
      return false;
  }
};

/**
 * Opens a source for images that Cesium can draw on the ground.
 * @param layer - The Atlas layer with the URL, style and image format.
 * @param signal - Stops the WMTS request if the layer is removed.
 * @param wmsParameters - The active WMS filter and time, if set.
 * @returns The provider, or undefined if the source cannot be used in 3D.
 */
export const createImageryProvider = async (
  layer: ILayer,
  signal: AbortSignal,
  wmsParameters: IWmsImageryParameters = {},
) => {
  if (!supportsGlobeImagery(layer)) {
    return;
  }

  const {
    Rectangle,
    UrlTemplateImageryProvider,
    WebMapServiceImageryProvider,
    WebMapTileServiceImageryProvider,
    WebMercatorTilingScheme,
  } = await import("cesium");
  signal.throwIfAborted();
  const tilingScheme = new WebMercatorTilingScheme();

  if (layer.source_type === ELayerTypes.WMS || layer.source_type === ELayerTypes.WMS_WFS) {
    return new WebMapServiceImageryProvider({
      url: layer.url,
      layers: layer.name,
      parameters: {
        request: "GetMap",
        format: layer.format || "image/png",
        styles: layer.server_style || "",
        transparent: true,
        ...wmsParameters,
      },
      tilingScheme,
      enablePickFeatures: false,
    });
  }

  if (layer.source_type === ELayerTypes.XYZ) {
    return new UrlTemplateImageryProvider({ url: layer.url, tilingScheme, enablePickFeatures: false });
  }

  const capabilitiesUrl = new URL(layer.url, window.location.href);
  capabilitiesUrl.searchParams.set("service", "WMTS");
  capabilitiesUrl.searchParams.set("request", "GetCapabilities");
  const response = await fetch(capabilitiesUrl, { signal });
  if (!response.ok) {
    throw new Error(`Could not load WMTS capabilities (${response.status})`);
  }

  const capabilities = new WMTSCapabilities().read(await response.text());
  const options = optionsFromCapabilities(capabilities, {
    layer: layer.name,
    projection: "EPSG:3857",
    ...(layer.format ? { format: layer.format } : {}),
    ...(layer.server_style ? { style: layer.server_style } : {}),
  });
  const url = options?.urls?.[0];
  const projection = options && getProjection(options.projection);
  const world = projection?.getExtent();
  if (!options || !url || projection?.getCode() !== "EPSG:3857" || !world) {
    return;
  }

  const grid = options.tileGrid;
  const worldWidth = world[2] - world[0];
  const [tileWidth, tileHeight] = toSize(grid.getTileSize(0));
  // Cesium's Web Mercator scheme uses a global, top-left grid that doubles at each level.
  const matchesGrid = grid.getResolutions().every((resolution, level) => {
    const [x, y] = grid.getOrigin(level);
    const [width, height] = toSize(grid.getTileSize(level));
    return (
      Math.abs(x - world[0]) < 1 &&
      Math.abs(y - world[3]) < 1 &&
      width === tileWidth &&
      height === tileHeight &&
      Math.abs(resolution * width * 2 ** level - worldWidth) < 1 &&
      Math.abs(resolution * height * 2 ** level - worldWidth) < 1
    );
  });
  if (!matchesGrid) {
    return;
  }

  const extent = grid.getExtent();
  const bounds = extent && transformExtent(extent, projection, "EPSG:4326");
  const tileMatrixLabels = grid.getMatrixIds();
  return new WebMapTileServiceImageryProvider({
    url,
    layer: options.layer,
    style: options.style,
    format: options.format,
    tileMatrixSetID: options.matrixSet,
    tileMatrixLabels,
    maximumLevel: tileMatrixLabels.length - 1,
    tileWidth,
    tileHeight,
    tilingScheme,
    rectangle: bounds ? Rectangle.fromDegrees(bounds[0], bounds[1], bounds[2], bounds[3]) : undefined,
  });
};
