<template>
  <div v-if="false"></div>
</template>

<script setup lang="ts">
import { ref, shallowRef, watch, onMounted, onUnmounted, inject } from "vue";
import TileLayer from "ol/layer/Tile";
import Projection from "ol/proj/Projection";
import WMTSCapabilities from "ol/format/WMTSCapabilities";
import WMTSSource, { optionsFromCapabilities, type Options } from "ol/source/WMTS";
import { useCompareLayers } from "@/composables/useCompareLayers";
import { useMapStore } from "@/stores/map_store";
import { createWmtsImageryProvider } from "../../Cesium/imagery";
import Map from "ol/Map";

interface OlWmtsLayerProps {
  id: string;
  mapId: string;
  name: string;
  url: string;
  isVisible: boolean;
  show3d?: boolean;
  opacity: number;
  serverStyle?: string;
  zIndex: number;
  format: string;
  minZoom?: number;
  maxZoom?: number;
}

const { id, mapId, name, url, isVisible, show3d, opacity, serverStyle, zIndex, format, minZoom, maxZoom } =
  defineProps<OlWmtsLayerProps>();

const map = inject("map") as Map;
const mapStore = useMapStore(mapId);

const rdProjection = new Projection({
  code: "EPSG:28992",
  units: "m",
});

const setupSwipeEffect = ref<null | (() => void)>(null);
const handlePrerender = ref<null | ((event: any) => void)>(null);
const handlePostrender = ref<null | ((event: any) => void)>(null);
const compareLayerSettings = ref<{ active: boolean; id: string | null }>({ active: false, id: null });

let tileLayer: TileLayer<WMTSSource> | null = null;
const wmtsImageryFor3D = shallowRef<{ source: WMTSSource; options: Options }>();
let capabilitiesRequest: AbortController | undefined;

/**
 * Loads the WMTS service settings and builds the OpenLayers tile source.
 *
 * @remarks
 * The Dutch RD grid draws the 2D layer. The Web Mercator options are kept for 3D.
 */
const setSource = async () => {
  capabilitiesRequest?.abort();
  const { signal } = (capabilitiesRequest = new AbortController());
  try {
    const capabilitiesUrl = new URL(url, window.location.href);
    capabilitiesUrl.searchParams.set("REQUEST", "GetCapabilities");
    capabilitiesUrl.searchParams.set("service", "wmts");
    const response = await fetch(capabilitiesUrl, { signal });
    if (!response.ok) {
      throw new Error(`Could not load WMTS capabilities (${response.status})`);
    }
    const caps = new WMTSCapabilities().read(await response.text());
    if (signal.aborted || !tileLayer) {
      return;
    }

    const layerOptions = { layer: name, format, style: serverStyle || null };
    const options = optionsFromCapabilities(caps, {
      ...layerOptions,
      matrixSet: "EPSG:28992",
      projection: rdProjection,
      crossOrigin: "anonymous",
    });

    if (!options) {
      return;
    }

    const wmtsSource = new WMTSSource(options);
    wmtsSource.set("olcs_skip", true);
    const mercatorOptions = optionsFromCapabilities(caps, { ...layerOptions, projection: "EPSG:3857" });

    wmtsSource.on("tileloadend", () => {
      if (!compareLayerSettings.value.active) return;
      setupSwipeEffect.value?.();
      map.render();
    });

    tileLayer.setSource(wmtsSource);
    wmtsImageryFor3D.value = mercatorOptions ? { source: wmtsSource, options: mercatorOptions } : undefined;
  } catch (error) {
    if (!signal.aborted) {
      console.error("Could not load WMTS layer", name, error);
    }
  }
};

watch(
  () => (show3d && isVisible ? wmtsImageryFor3D.value : undefined),
  async (imagery, _, onCleanup) => {
    if (!imagery || imagery.source.get("olcs_provider")) {
      return;
    }
    let active = true;
    onCleanup(() => {
      active = false;
    });

    try {
      const provider = await createWmtsImageryProvider(imagery.options);
      if (active && provider) {
        // OL-Cesium reads the provider from the source when the layer changes.
        imagery.source.set("olcs_provider", provider);
        tileLayer?.changed();
      }
    } catch (error) {
      console.error("Could not prepare WMTS layer for 3D", name, error);
    }
  },
);

onMounted(() => {
  // Create tile layer with undefined source initially
  tileLayer = new TileLayer({
    visible: isVisible,
    opacity: opacity,
    zIndex: zIndex,
    source: undefined,
    minZoom: minZoom ? minZoom - 1 : undefined,
    maxZoom: maxZoom ? maxZoom : undefined,
  });

  map.addLayer(tileLayer);

  // Initialize compare layer handlers (prerender/postrender)
  const compareLayers = useCompareLayers(map, mapStore, tileLayer, id);
  setupSwipeEffect.value = compareLayers.setupSwipeEffect;
  handlePrerender.value = compareLayers.handlePrerender;
  handlePostrender.value = compareLayers.handlePostrender;

  // Set source if visible
  if (isVisible) {
    setSource();
  }
});

onUnmounted(() => {
  capabilitiesRequest?.abort();
  if (tileLayer) {
    map.removeLayer(tileLayer);
  }

  tileLayer?.un("prerender", handlePrerender.value!);
  tileLayer?.un("postrender", handlePostrender.value!);
});

watch(
  () => url,
  (value) => {
    if (tileLayer?.getSource()) {
      tileLayer.getSource().set("url", value);
    }
  },
);

watch(
  () => name,
  (value) => {
    tileLayer?.set("name", value);
  },
);

watch(
  () => isVisible,
  (value) => {
    tileLayer?.set("visible", value);

    if (value && !tileLayer?.getSource()) {
      setSource();
    }
  },
);

watch(
  () => opacity,
  (value) => {
    tileLayer?.set("opacity", value);
  },
);

// --- Watch compare layer selection
watch(
  () => [mapStore.leftSelectedCompareLayerId],
  (value, oldValue) => {
    if (mapStore.leftSelectedCompareLayerId === id && !compareLayerSettings.value.active) {
      compareLayerSettings.value = { active: true, id: mapStore.leftSelectedCompareLayerId };
      setupSwipeEffect.value?.();
      map.render();
      return;
    }

    if (
      compareLayerSettings.value.active &&
      compareLayerSettings.value.id === id &&
      mapStore.rightSelectedCompareLayerId !== id &&
      (!mapStore.leftSelectedCompareLayerId || value !== oldValue)
    ) {
      compareLayerSettings.value = { active: false, id: null };
      tileLayer?.un("prerender", handlePrerender.value!);
      tileLayer?.un("postrender", handlePostrender.value!);
      map.render();
    }
  },
);

watch(
  () => [mapStore.rightSelectedCompareLayerId],
  (value, oldValue) => {
    if (mapStore.rightSelectedCompareLayerId === id && !compareLayerSettings.value.active) {
      compareLayerSettings.value = { active: true, id: mapStore.rightSelectedCompareLayerId };
      setupSwipeEffect.value?.();
      map.render();
      return;
    }

    if (
      compareLayerSettings.value.active &&
      compareLayerSettings.value.id === id &&
      mapStore.leftSelectedCompareLayerId !== id &&
      (!mapStore.rightSelectedCompareLayerId || value !== oldValue)
    ) {
      compareLayerSettings.value = { active: false, id: null };
      tileLayer?.un("prerender", handlePrerender.value!);
      tileLayer?.un("postrender", handlePostrender.value!);
      map.render();
    }
  },
);

watch(
  () => mapStore.comparePercentage,
  () => {
    if (compareLayerSettings.value.active) {
      map.render();
    }
  },
);
</script>

<style scoped></style>
