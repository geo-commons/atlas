<template>
  <div v-if="false"></div>
</template>

<script setup>
import { inject, onMounted, onUnmounted, toRaw, watch } from "vue";
import VectorLayer from "ol/layer/Vector";
import { bbox as bboxStrategy } from "ol/loadingstrategy";
import GeoJSON from "ol/format/GeoJSON";
import Cluster from "ol/source/Cluster";
import VectorSource from "ol/source/Vector";
import { Circle, Fill, Style, Text } from "ol/style";
import OpenLayersParser from "geostyler-openlayers-parser";
import { useMapStore } from "@/stores/map_store";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { DEFAULT_WFS_STYLE, getWfsClientStyle } from "@/utils/wfs-style";

const olParser = new OpenLayersParser();

const props = defineProps({
  id: String,
  mapId: String,
  name: String,
  url: String,
  layer: String,
  isVisible: Boolean,
  isSelectable: Boolean,
  isClustered: Boolean,
  selectedFeatures: Array,
  opacity: Number,
  clientStyle: Object,
  zIndex: Number,
  minZoom: Number,
  maxZoom: Number,
});

const map = inject("map");
const mapStore = useMapStore(props.mapId);

let featureSource;
let source;
let tileLayer;

const getStyle = async (inputStyle) => {
  const clientStyle = getWfsClientStyle(inputStyle);
  if (!clientStyle) return DEFAULT_WFS_STYLE;

  try {
    const olStyle = await olParser.writeStyle(toRaw(clientStyle));
    return olStyle.output;
  } catch (e) {
    console.error("Unable to parse style", props.name, e);
  }

  return DEFAULT_WFS_STYLE;
};

/**
 * Creates the style callback for a clustered WFS layer.
 * @param style - The layer style for individual features, as static styles or a style function.
 * @returns A callback that draws a count for groups and evaluates singleton styles on the original feature.
 */
const getClusterStyle = (style) => {
  const styles = {};

  return (feature, resolution) => {
    const clusteredFeatures = feature.get("features");
    if (!clusteredFeatures?.length || clusteredFeatures.length === 1) {
      // GeoStyler filters read WFS attributes that are absent from the cluster wrapper.
      return typeof style === "function" ? style(clusteredFeatures?.[0] ?? feature, resolution) : style;
    }

    const count = clusteredFeatures.length;
    if (!styles[count]) {
      styles[count] = new Style({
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

    return styles[count];
  };
};

onMounted(async () => {
  featureSource = new VectorSource({
    format: new GeoJSON(),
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
    feature.set("layer_id", props.id, true);
  });

  // If features on layer should be clustered we change the source to a Cluster source
  source = props.isClustered ? new Cluster({ distance: 40, source: featureSource }) : featureSource;

  tileLayer = new VectorLayer({
    id: props.id,
    name: props.name,
    visible: props.isVisible,
    source: source,
    opacity: props.opacity,
    zIndex: props.zIndex,
    selectable: props.isSelectable,
    minZoom: props.minZoom ? props.minZoom - 1 : undefined,
    maxZoom: props.maxZoom ? props.maxZoom : undefined,
  });

  map.addLayer(tileLayer);

  const style = await getStyle(props.clientStyle);
  tileLayer.setStyle(props.isClustered ? getClusterStyle(style) : style);
});

onUnmounted(() => {
  map.removeLayer(tileLayer);
});

// Watch for prop changes
watch(
  () => props.url,
  (value) => {
    source.set("url", value);
  },
);

watch(
  () => props.name,
  (value) => {
    tileLayer.set("name", value);
  },
);

watch(
  () => props.isVisible,
  (value) => {
    tileLayer.setVisible(value);
  },
);

watch(
  () => props.opacity,
  (value) => {
    tileLayer.set("opacity", value);
  },
);

watch(
  () => props.clientStyle,
  async (value) => {
    const style = await getStyle(value);
    tileLayer.setStyle(props.isClustered ? getClusterStyle(style) : style);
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
