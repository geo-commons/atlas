import { expect, it } from "vitest";
import { getWmsFeatureInfoUrl } from "@/services/wms";
import { createLayer } from "../factories/layer.factory";
import { createMapStore } from "../factories/mapStore.factory";
import { createPosition } from "../factories/position.factory";

it.each([
  ["text/html", 100],
  ["application/json", 20],
])("lets the WMS caller request %s with a limit of %d results", (infoFormat, featureCount) => {
  const layer = createLayer({ url: "https://example.com/wms" });
  const state = createMapStore({ selectedTimeSliderLayerId: layer.id });
  const position = createPosition({ center: [155000, 463000], marker: [155010, 463010], zoom: 16 });
  const url = getWmsFeatureInfoUrl(layer, state, position, { infoFormat, featureCount });

  expect(Object.fromEntries(new URL(url!).searchParams)).toMatchObject({
    REQUEST: "GetFeatureInfo",
    QUERY_LAYERS: layer.name,
    CRS: "EPSG:28992",
    TIME: "2020-01-01T00:00:00.000Z/2024-12-31T23:59:59.999Z",
    info_format: infoFormat,
    feature_count: String(featureCount),
  });
});
