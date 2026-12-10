<template>
  <div v-if="false"></div>
</template>

<script setup>
import { inject, onMounted, onUnmounted, toRaw, watch } from "vue";
import { unByKey } from "ol/Observable";
import VectorLayer from "ol/layer/Vector";
import { bbox as bboxStrategy } from "ol/loadingstrategy";
import GeoJSON from "ol/format/GeoJSON";
import Cluster from "ol/source/Cluster";
import VectorSource from "ol/source/Vector";
import { Circle, Fill, Stroke, Style, Text } from "ol/style";
import OpenLayersParser from "geostyler-openlayers-parser";
import { useMapStore } from "@/stores/map_store";
import { getLayerFilter } from "@/utils/layer-filter-wfs";

const olParser = new OpenLayersParser();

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
  show3d: Boolean,
});

const map = inject("map");
const mapStore = useMapStore(props.mapId);

let featureSource;
let source;
let tileLayer;
let moveEndListener;

const loadVisibleFeaturesIn3D = () => {
  const view = map.getView();
  const size = map.getSize();
  const zoom = view.getZoom();
  if (!props.show3d || !props.isVisible || !size || zoom <= tileLayer.getMinZoom() || zoom > tileLayer.getMaxZoom()) {
    return;
  }

  // OL-Cesium hides the OL renderer, which normally loads the WFS bounding box.
  featureSource.loadFeatures(view.calculateExtent(size), view.getResolution(), view.getProjection());
};

const getStyle = async (inputStyle) => {
  if (!inputStyle || Object.keys(inputStyle).length === 0) {
    return DEFAULT_STYLE;
  }

  try {
    const olStyle = await olParser.writeStyle(toRaw(inputStyle));
    return olStyle.output;
  } catch (e) {
    console.error("Unable to parse style", props.name, e);
  }

  return DEFAULT_STYLE;
};

/**
 * Creates styles for clustered features while retaining the configured layer style for individual features.
 * @param style - The layer style used when a cluster contains one feature.
 * @returns An OpenLayers style function for clustered features.
 */
const getClusterStyle = (style) => {
  const styles = {};

  return (feature) => {
    const clusteredFeatures = feature.get("features");
    if (!clusteredFeatures || clusteredFeatures.length === 1) return style;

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
    altitudeMode: "clampToGround",
    visible: props.isVisible,
    source: source,
    opacity: props.opacity,
    zIndex: props.zIndex,
    selectable: props.isSelectable,
    minZoom: props.minZoom ? props.minZoom - 1 : undefined,
    maxZoom: props.maxZoom ? props.maxZoom : undefined,
  });

  const style = await getStyle(
    props.clientStyle && props.clientStyle["default"] ? props.clientStyle["default"] : props.clientStyle,
  );
  if (!tileLayer) {
    return;
  }
  tileLayer.setStyle(props.isClustered ? getClusterStyle(style) : style);
  map.addLayer(tileLayer);
  moveEndListener = map.on("moveend", loadVisibleFeaturesIn3D);
  loadVisibleFeaturesIn3D();
});

onUnmounted(() => {
  map.removeLayer(tileLayer);
  tileLayer = null;
  if (moveEndListener) {
    unByKey(moveEndListener);
  }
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
    loadVisibleFeaturesIn3D();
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
    tileLayer?.setStyle(props.isClustered ? getClusterStyle(style) : style);
  },
);

watch(
  () => mapStore.layerFilters,
  () => {
    featureSource.refresh();
    loadVisibleFeaturesIn3D();
  },
  { deep: true },
);
watch(() => props.show3d, loadVisibleFeaturesIn3D);
</script>
