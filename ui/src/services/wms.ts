import TileWMS from "ol/source/TileWMS";
import View from "ol/View";
import type { ILayer } from "@/types/layer";
import type { IPosition } from "@/types/map";
import type { IMapStore } from "@/types/mapStore";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { getWmsTimeParameter } from "@/utils/wms-time";

interface IWmsFeatureInfoOptions {
  infoFormat: string;
  featureCount: number;
}

/**
 * Builds a WMS GetFeatureInfo URL with the current time and layer filters.
 *
 * @param layer - The WMS layer to query.
 * @param mapStore - The active time and layer filters for this map.
 * @param position - The map view and selected point in the Dutch RD grid.
 * @param options - The response format and maximum number of results.
 * @returns The URL, or `undefined` if there is no point to query.
 */
export const getWmsFeatureInfoUrl = (
  layer: Pick<ILayer, "id" | "name" | "url" | "is_time_enabled">,
  mapStore: IMapStore,
  position: Pick<IPosition, "center" | "zoom" | "marker">,
  { infoFormat, featureCount }: IWmsFeatureInfoOptions,
): string | undefined => {
  if (!position.marker) {
    return;
  }

  const time = getWmsTimeParameter(mapStore, layer.id, layer.is_time_enabled === true);
  const filter = getLayerFilter(mapStore.layerFilters, layer.id);
  const source = new TileWMS({
    url: layer.url,
    params: {
      LAYERS: layer.name,
      ...(time ? { TIME: time } : {}),
      ...(filter ? { FILTER: filter } : {}),
      TILED: true,
    },
  });
  const view = new View({ center: position.center, zoom: position.zoom });
  return source.getFeatureInfoUrl(position.marker, view.getResolution()!, "EPSG:28992", {
    info_format: infoFormat,
    feature_count: featureCount,
  });
};
