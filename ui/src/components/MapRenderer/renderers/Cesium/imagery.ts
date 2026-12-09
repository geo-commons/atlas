import { ELayerTypes, type ILayer } from "@/types/layer";
import WMTSCapabilities from "ol/format/WMTSCapabilities";
import { get as getProjection, transformExtent } from "ol/proj";
import { toSize } from "ol/size";
import { optionsFromCapabilities } from "ol/source/WMTS";

export const createImageryProvider = async (layer: ILayer, signal: AbortSignal) => {
  if (!layer.url || layer.source?.authenticate) {
    return;
  }

  const {
    Rectangle,
    UrlTemplateImageryProvider,
    WebMapServiceImageryProvider,
    WebMapTileServiceImageryProvider,
    WebMercatorTilingScheme,
  } = await import("cesium");
  const tilingScheme = new WebMercatorTilingScheme();

  if (layer.source_type === ELayerTypes.WMS || layer.source_type === ELayerTypes.WMS_WFS) {
    return new WebMapServiceImageryProvider({
      url: layer.url,
      layers: layer.name,
      parameters: { format: layer.format || "image/png", styles: layer.server_style || "", transparent: true },
      tilingScheme,
      enablePickFeatures: false,
    });
  }

  if (layer.source_type === ELayerTypes.XYZ && layer.projection === "EPSG:3857") {
    return new UrlTemplateImageryProvider({ url: layer.url, tilingScheme, enablePickFeatures: false });
  }

  if (layer.source_type !== ELayerTypes.WMTS) {
    return;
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
