import { get as getProjection, transformExtent } from "ol/proj";
import { toSize } from "ol/size";
import type { Options } from "ol/source/WMTS";

/**
 * Builds a Cesium imagery provider for a WMTS layer.
 *
 * Atlas draws WMTS in the Dutch RD grid, which Cesium does not support. This
 * uses the Web Mercator matrix set from the same capabilities document.
 */
export const createWmtsImageryProvider = async (options: Options) => {
  const url = options.urls?.[0] ?? options.url;
  const projection = getProjection(options.projection);
  const world = projection?.getExtent();
  if (!url || projection?.getCode() !== "EPSG:3857" || !world) {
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
  const { Rectangle, WebMapTileServiceImageryProvider, WebMercatorTilingScheme } = await import("cesium");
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
    tilingScheme: new WebMercatorTilingScheme(),
    rectangle: bounds ? Rectangle.fromDegrees(bounds[0], bounds[1], bounds[2], bounds[3]) : undefined,
  });
};
