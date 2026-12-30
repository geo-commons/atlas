<template>
  <div v-if="false"></div>
</template>

<script setup>
import { computed, inject, onMounted, onUnmounted, toRaw, watch } from "vue";
import { unByKey } from "ol/Observable";
import VectorLayer from "ol/layer/Vector";
import { bbox as bboxStrategy } from "ol/loadingstrategy";
import GeoJSON from "ol/format/GeoJSON";
import Cluster from "ol/source/Cluster";
import VectorSource from "ol/source/Vector";
import { Circle, Fill, Stroke, Style, Text } from "ol/style";
import { toFunction } from "ol/style/Style";
import OpenLayersParser from "geostyler-openlayers-parser";
import GeoJSONForClustering from "@/components/MapRenderer/utils/geojson-for-clustering";
import { useMapStore } from "@/stores/map_store";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { SELECTION_STYLE } from "../selection-style";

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
const canvasSymbols = new WeakMap();

const selectedFeature = computed(() => {
  if (!props.show3d || !props.isVisible || !props.isSelectable) {
    return;
  }
  if (mapStore.layers.some((layer) => layer.id === props.id && layer.disable_highlighted_style)) {
    return;
  }
  return toRaw(props.selectedFeatures?.find((feature) => feature.get("layer_id") === props.id));
});

let featureSource;
let source;
let tileLayer;
let moveEndListener;

/**
 * Loads WFS features in the area shown in 3D.
 *
 * @remarks
 * OL-Cesium hides the OpenLayers renderer, which would normally load the features for that area.
 */
const loadVisibleFeaturesIn3D = () => {
  const view = map.getView();
  const size = map.getSize();
  const zoom = view.getZoom();
  if (!props.show3d || !props.isVisible || !size || zoom <= tileLayer.getMinZoom() || zoom > tileLayer.getMaxZoom()) {
    return;
  }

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
 * @param individualStyle - The style function used when a cluster contains one feature.
 * @returns An OpenLayers style function for clustered features.
 */
const getClusterStyle = (individualStyle) => {
  const styles = {};

  return (feature, resolution) => {
    const clusteredFeatures = feature.get("layer_id") ? undefined : feature.get("features");
    if (!clusteredFeatures || clusteredFeatures.length === 1) {
      return individualStyle(clusteredFeatures?.[0] ?? feature, resolution);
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

/**
 * Shares a point style with OL-Cesium by giving it a canvas for the point image.
 *
 * @remarks
 * OpenLayers can cache the point image as an ImageBitmap. OL-Cesium needs a canvas
 * or an image element. Reuse the canvas if the same bitmap is drawn again.
 *
 * @param style - The OpenLayers style for the feature.
 * @returns The style with a canvas for the image, if one was needed.
 */
const withCanvasSymbol = (style) => {
  const symbol = style.getImage();
  const bitmap = symbol?.getImage(1);
  if (typeof ImageBitmap === "undefined" || !(bitmap instanceof ImageBitmap)) {
    return style;
  }

  let canvas = canvasSymbols.get(bitmap);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    canvasSymbols.set(bitmap, canvas);
  }
  const canvasSymbol = Object.create(symbol, {
    getImage: { value: (pixelRatio) => (pixelRatio === 1 ? canvas : symbol.getImage(pixelRatio)) },
  });
  return Object.create(style, { getImage: { value: () => canvasSymbol } });
};

const setLayerStyle = (style) => {
  const normalStyle = toFunction(style);
  const individualStyle = (feature, resolution) =>
    selectedFeature.value === feature ? SELECTION_STYLE : normalStyle(feature, resolution);
  const layerStyle = props.isClustered ? getClusterStyle(individualStyle) : individualStyle;
  tileLayer?.setStyle((feature, resolution) => {
    const resolvedStyle = layerStyle(feature, resolution);
    return Array.isArray(resolvedStyle)
      ? resolvedStyle.map(withCanvasSymbol)
      : resolvedStyle && withCanvasSymbol(resolvedStyle);
  });
};

onMounted(async () => {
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
    const originalFeature = clusterFormat?.getOriginalFeature(feature) ?? feature;
    originalFeature.set("layer_id", props.id, true);
    const options = originalFeature.get("cesiumOptions");
    // OL-Cesium's default eye offset can push ground symbols into the terrain when zooming.
    feature.set("cesiumOptions", { eyeOffset: { x: 0, y: 0, z: 0 }, ...options }, true);
  });

  source = clusterFormat
    ? new Cluster({ distance: 40, source: featureSource, createCluster: clusterFormat.createCluster })
    : featureSource;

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
  setLayerStyle(style);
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
  () => props.isSelectable,
  (value) => {
    tileLayer?.set("selectable", value);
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
    setLayerStyle(await getStyle(value));
  },
);

watch(selectedFeature, (feature, previousFeature) => {
  // OL-Cesium updates the existing symbol when the vector source reports a feature change.
  previousFeature?.changed();
  feature?.changed();
});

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
