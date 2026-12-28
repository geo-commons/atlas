<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { inject, onMounted, onUnmounted, toRaw, watch } from "vue";
import Feature from "ol/Feature";
import type OlMap from "ol/Map";
import VectorLayer from "ol/layer/Vector";
import { bbox as bboxStrategy } from "ol/loadingstrategy";
import GeoJSON from "ol/format/GeoJSON";
import Cluster from "ol/source/Cluster";
import VectorSource from "ol/source/Vector";
import { Circle, Fill, Stroke, Style, Text } from "ol/style";
import type { StyleFunction, StyleLike } from "ol/style/Style";
import OpenLayersParser from "geostyler-openlayers-parser";
import GeoJSONForClustering from "@/components/MapRenderer/utils/geojson-for-clustering";
import { useMapStore } from "@/stores/map_store";
import { getLayerFilter } from "@/utils/layer-filter-wfs";

interface IOlWfsLayerProps {
  id: string;
  mapId: string;
  name: string;
  url: string;
  layer?: string;
  isVisible?: boolean;
  isSelectable?: boolean;
  isClustered?: boolean;
  selectedFeatures?: Feature[];
  opacity: number;
  clientStyle?: Record<string, unknown> | null;
  zIndex?: number;
  minZoom?: number | null;
  maxZoom?: number | null;
}

const olParser = new OpenLayersParser();
type GeoStylerStyle = Parameters<OpenLayersParser["writeStyle"]>[0];

const DEFAULT_STYLE = [
  new Style({
    stroke: new Stroke({
      color: "blue",
      width: 3,
    }),
    fill: new Fill({
      color: "rgba(0, 0, 255, 0.1)",
    }),
  }),
  new Style({
    image: new Circle({
      radius: 10,
      fill: new Fill({
        color: "blue",
      }),
    }),
  }),
];

const props = defineProps<IOlWfsLayerProps>();
const map = inject("map") as OlMap;
const mapStore = useMapStore(props.mapId);

let featureSource: VectorSource;
let vectorLayer: VectorLayer<VectorSource>;

/**
 * Converts the configured GeoStyler JSON to an OpenLayers style.
 *
 * @param inputStyle - The layer's style JSON after unwrapping any `default` entry.
 * @returns The parsed style, or the default WFS style if the input is missing or cannot be parsed.
 */
const getStyle = async (inputStyle: unknown): Promise<StyleLike> => {
  if (!inputStyle || typeof inputStyle !== "object" || Object.keys(inputStyle).length === 0) {
    return DEFAULT_STYLE;
  }

  try {
    const { output, errors } = await olParser.writeStyle(toRaw(inputStyle) as GeoStylerStyle);
    if (errors?.length) throw errors[0];
    return output ?? DEFAULT_STYLE;
  } catch (e) {
    console.error("Unable to parse style", props.name, e);
  }

  return DEFAULT_STYLE;
};

/**
 * Creates the style callback for a clustered WFS layer.
 *
 * @param layerStyle - The configured style for an individual WFS feature, as static styles or a style function.
 * @returns A callback that draws a count badge for groups and applies `layerStyle` to singletons.
 *
 * @remarks
 * For a singleton, the style function receives the original WFS feature and the current map resolution.
 * The cluster wrapper does not contain the attributes used by GeoStyler rules.
 */
const getClusterStyle = (layerStyle: StyleLike): StyleFunction => {
  const stylesByCount: Record<number, Style> = {};

  return (feature, resolution) => {
    const clusteredFeatures: Feature[] | undefined = feature.get("features");
    const count = clusteredFeatures?.length ?? 0;
    if (count < 2) {
      return typeof layerStyle === "function" ? layerStyle(clusteredFeatures?.[0] ?? feature, resolution) : layerStyle;
    }

    if (!stylesByCount[count]) {
      stylesByCount[count] = new Style({
        image: new Circle({
          radius: Math.max(12, Math.min(24, 10 + Math.log2(count) * 3)),
          fill: new Fill({ color: "rgba(0, 102, 255, 0.8)" }),
        }),
        text: new Text({
          text: String(count),
          fill: new Fill({ color: "white" }),
        }),
      });
    }

    return stylesByCount[count];
  };
};

onMounted(() => {
  const clusterFormat = props.isClustered ? new GeoJSONForClustering() : undefined;
  featureSource = new VectorSource({
    format: clusterFormat ?? new GeoJSON(),
    strategy: bboxStrategy,
    url: (extent) => {
      const params = new URLSearchParams([
        ["service", "WFS"],
        ["version", "2.0.0"],
        ["request", "GetFeature"],
        ["typeNames", props.name],
        ["outputFormat", "application/json"],
        ["srsname", "EPSG:28992"],
        ["count", "5000"],
      ]);

      params.set("FILTER", getLayerFilter(mapStore.layerFilters, props.id, extent) ?? "");

      const url = new URL(props.url);
      url.search = params.toString();

      return url.toString();
    },
  });

  featureSource.on("addfeature", ({ feature }) => {
    if (!feature) return;
    const originalFeature = clusterFormat?.getOriginalFeature(feature) ?? feature;
    originalFeature.set("layer_id", props.id, true);
  });

  const displaySource = clusterFormat
    ? new Cluster({
        distance: 40,
        source: featureSource,
        createCluster: (geometry, points) =>
          new Feature({ geometry, features: points.map(clusterFormat.getOriginalFeature) }),
      })
    : featureSource;

  vectorLayer = new VectorLayer({
    properties: {
      id: props.id,
      name: props.name,
      selectable: props.isSelectable,
    },
    visible: props.isVisible,
    source: displaySource,
    opacity: props.opacity,
    zIndex: props.zIndex,
    minZoom: props.minZoom ? props.minZoom - 1 : undefined,
    maxZoom: props.maxZoom ? props.maxZoom : undefined,
  });

  map.addLayer(vectorLayer);

  watch(
    () => props.clientStyle?.default ?? props.clientStyle,
    async (inputStyle, _, onCleanup) => {
      let isCurrent = true;
      onCleanup(() => {
        isCurrent = false;
      });

      const style = await getStyle(inputStyle);
      if (isCurrent) {
        vectorLayer.setStyle(props.isClustered ? getClusterStyle(style) : style);
      }
    },
    { immediate: true },
  );
});

onUnmounted(() => {
  map.removeLayer(vectorLayer);
});

// Watch for prop changes
watch(
  () => props.url,
  (value) => {
    vectorLayer.getSource()?.set("url", value);
  },
);

watch(
  () => props.name,
  (value) => {
    vectorLayer.set("name", value);
  },
);

watch(
  () => props.isVisible,
  (value) => {
    vectorLayer.setVisible(value);
  },
);

watch(
  () => props.opacity,
  (value) => {
    vectorLayer.set("opacity", value);
  },
);

watch(
  () => mapStore.layerFilters,
  () => {
    featureSource.refresh();
  },
  { deep: true },
);
</script>
