<template>
  <section class="preview" aria-label="3D-kaart">
    <div ref="container" class="scene"></div>
    <div
      v-if="loading || message || tilesetMessages.length || baseLayerMessage || terrainMessage"
      class="status"
      role="status"
    >
      <div v-if="loading || message">{{ message || "3D-kaartlagen worden geladen…" }}</div>
      <div v-for="{ id, message: tilesetMessage } in tilesetMessages" :key="id">{{ tilesetMessage }}</div>
      <div v-if="baseLayerMessage">{{ baseLayerMessage }}</div>
      <div v-if="terrainMessage">{{ terrainMessage }}</div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type {
  Cartesian3 as CartesianPosition,
  Cesium3DTileset,
  CesiumWidget,
  ImageryLayer,
  ScreenSpaceEventHandler,
  TerrainProvider,
} from "cesium";
import type { ILayer } from "@/types/layer";
import type { IGlobeFeature, IGlobeView } from "@/types/map";
import { computed, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef, watch } from "vue";
import { createImageryProvider } from "./imagery";

const terrainUrl =
  "https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/digitaalterreinmodel/quantized-mesh/";
const props = defineProps<{
  layers: ILayer[];
  baseLayer?: ILayer | null;
  initialView: IGlobeView;
}>();
const emit = defineEmits<{ "select-feature": [feature: IGlobeFeature | null] }>();
interface ITilesetState {
  url: string;
  tileset?: Cesium3DTileset;
  message?: string;
}

const container = ref<HTMLDivElement | null>(null);
const initializing = ref(true);
const message = ref("");
const baseLayerMessage = ref("");
const terrainMessage = ref("");
const widget = shallowRef<CesiumWidget>();
const tilesets = shallowReactive(new Map<string, ITilesetState>());
const loading = computed(
  () => initializing.value || Array.from(tilesets.values()).some((state) => !state.tileset && !state.message),
);
const tilesetMessages = computed(() =>
  Array.from(tilesets).flatMap(([id, state]) => (state.message ? [{ id, message: state.message }] : [])),
);
let baseImageryLayer: ImageryLayer | undefined;
let readPosition: (() => IGlobeView | undefined) | undefined;
let moveToDestination: ((destination: IGlobeView) => Promise<void>) | undefined;
let clearLocationMarker: (() => void) | undefined;
let changeZoom: ((levels: number) => void) | undefined;
let clearHighlight: (() => void) | undefined;
let pendingDestination: IGlobeView | null = null;

const loadTileset = async (activeWidget: CesiumWidget, layer: ILayer, state: ITilesetState) => {
  const isCurrent = () => !activeWidget.isDestroyed() && tilesets.get(layer.id) === state;

  try {
    const { Cesium3DTileset } = await import("cesium");
    if (!isCurrent()) {
      return;
    }

    const tileset = await Cesium3DTileset.fromUrl(state.url);
    if (!isCurrent()) {
      tileset.destroy();
      return;
    }

    tileset.tileFailed.addEventListener((error) => {
      if (isCurrent()) {
        console.error("Could not load a 3D tile", error);
        state.message = `Een deel van ${layer.title} kon niet worden geladen.`;
      }
    });
    activeWidget.scene.primitives.add(tileset);
    state.tileset = tileset;
    activeWidget.scene.requestRender();
  } catch (error) {
    if (isCurrent()) {
      console.error("Could not load the 3D Tiles layer", error);
      state.message = `${layer.title} kon niet worden geladen.`;
    }
  }
};

watch([widget, () => props.layers], ([activeWidget, layers]) => {
  if (!activeWidget || activeWidget.isDestroyed()) {
    return;
  }

  const urls = new Map(layers.map(({ id, url }) => [id, url]));
  for (const [id, state] of tilesets) {
    if (urls.get(id) !== state.url) {
      tilesets.delete(id);
      if (state.tileset) {
        activeWidget.scene.primitives.remove(state.tileset);
      }
    }
  }

  for (const layer of layers) {
    if (!tilesets.has(layer.id)) {
      const state = shallowReactive<ITilesetState>({ url: layer.url });
      tilesets.set(layer.id, state);
      void loadTileset(activeWidget, layer, state);
    }
  }

  activeWidget.scene.requestRender();
});

watch([widget, () => props.baseLayer], async ([activeWidget, layer], _, onCleanup) => {
  if (!activeWidget || activeWidget.isDestroyed()) {
    return;
  }

  if (baseImageryLayer) {
    activeWidget.imageryLayers.remove(baseImageryLayer);
    baseImageryLayer = undefined;
    activeWidget.scene.requestRender();
  }
  baseLayerMessage.value = "";
  if (!layer) {
    return;
  }

  const controller = new AbortController();
  onCleanup(() => controller.abort());
  try {
    const provider = await createImageryProvider(layer, controller.signal);
    if (controller.signal.aborted || activeWidget.isDestroyed()) {
      return;
    }
    if (!provider) {
      baseLayerMessage.value = `${layer.title} is alleen beschikbaar in 2D.`;
      return;
    }

    provider.errorEvent.addEventListener(() => {
      if (!controller.signal.aborted) {
        baseLayerMessage.value = `Een deel van ${layer.title} kon niet worden geladen.`;
      }
    });
    baseImageryLayer = activeWidget.imageryLayers.addImageryProvider(provider, 0);
    baseImageryLayer.alpha = layer.opacity;
    activeWidget.scene.requestRender();
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error("Could not load the 3D base layer", error);
      baseLayerMessage.value = `${layer.title} kon niet worden geladen.`;
    }
  }
});

defineExpose({
  getPosition: () => readPosition?.(),
  zoomBy: (levels: number) => changeZoom?.(levels),
  clearSelection: () => clearHighlight?.(),
  goTo: (destination: IGlobeView) => {
    pendingDestination = destination;
    void moveToDestination?.(destination);
  },
  clearLocation: () => {
    pendingDestination = null;
    clearLocationMarker?.();
  },
});

onMounted(async () => {
  try {
    // Vite serves the assets on a different origin from Django during development.
    Object.assign(globalThis, { CESIUM_BASE_URL: new URL(`${import.meta.env.BASE_URL}cesium/`, import.meta.url).href });
    await import("cesium/Build/Cesium/Widgets/widgets.css");
    const {
      Cartesian2,
      Cartesian3,
      Cartographic,
      Cesium3DTileFeature,
      CesiumTerrainProvider,
      CesiumWidget,
      Color,
      HeadingPitchRange,
      Math: CesiumMath,
      Matrix4,
      PointPrimitiveCollection,
      PostProcessStageLibrary,
      ScreenSpaceEventType,
      sampleTerrainMostDetailed,
    } = await import("cesium");

    if (!container.value) {
      return;
    }

    const center = Cartographic.fromDegrees(...props.initialView.center);
    let terrainProvider: TerrainProvider | undefined;
    try {
      terrainProvider = await CesiumTerrainProvider.fromUrl(terrainUrl);
      await sampleTerrainMostDetailed(terrainProvider, [center]);
    } catch (error) {
      console.error("Could not load the 3D terrain or sample the initial map position", error);
      if (!terrainProvider) {
        terrainMessage.value = "Het terrein kon niet worden geladen. De kaart gebruikt een vlakke ondergrond.";
      }
    }

    if (!container.value) {
      return;
    }

    const activeWidget = new CesiumWidget(container.value, {
      baseLayer: false,
      terrainProvider,
      scene3DOnly: true,
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
      showRenderLoopErrors: false,
    });
    widget.value = activeWidget;
    activeWidget.scene.globe.baseColor = Color.fromCssColorString("#dce4ef");
    activeWidget.scene.renderError.addEventListener((_scene, error) => {
      console.error("Could not render the Cesium scene", error);
      message.value = "De 3D-kaart kan niet worden weergegeven.";
    });

    activeWidget.resize();
    const { camera, canvas, scene } = activeWidget;
    const pixelSize = (distance: number) =>
      camera.frustum.getPixelDimensions(canvas.clientWidth, canvas.clientHeight, distance, 1, new Cartesian2()).y;

    const positionCamera = (target: CartesianPosition, resolution: number, heading: number, pitch: number) => {
      camera.lookAt(target, new HeadingPitchRange(heading, pitch, resolution / pixelSize(1)));
      camera.lookAtTransform(Matrix4.IDENTITY);
      scene.requestRender();
    };

    positionCamera(
      Cartesian3.fromRadians(center.longitude, center.latitude, center.height ?? 0),
      props.initialView.resolution,
      0,
      -Math.PI / 4,
    );

    const getViewTarget = () => {
      const screenCenter = new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2);
      const ray = camera.getPickRay(screenCenter);
      return (ray && scene.globe.pick(ray, scene)) ?? camera.pickEllipsoid(screenCenter);
    };

    readPosition = () => {
      const target = getViewTarget();
      if (!target) {
        return;
      }

      const { longitude, latitude } = Cartographic.fromCartesian(target);
      return {
        center: [CesiumMath.toDegrees(longitude), CesiumMath.toDegrees(latitude)],
        resolution: pixelSize(Cartesian3.distance(camera.positionWC, target)),
      };
    };

    changeZoom = (levels) => {
      const target = getViewTarget();
      if (!target) {
        return;
      }

      const distance = Cartesian3.distance(camera.positionWC, target);
      const { minimumZoomDistance, maximumZoomDistance } = scene.screenSpaceCameraController;
      const nextDistance = CesiumMath.clamp(distance / 2 ** levels, minimumZoomDistance, maximumZoomDistance);
      camera.zoomIn(distance - nextDistance);
      scene.requestRender();
    };

    const locationMarker = scene.primitives.add(new PointPrimitiveCollection()).add({
      show: false,
      pixelSize: 13,
      color: Color.fromCssColorString("#0066ff"),
      outlineColor: Color.WHITE,
      outlineWidth: 3,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    });

    clearLocationMarker = () => {
      locationMarker.show = false;
      scene.requestRender();
    };

    moveToDestination = async (destination) => {
      const point = Cartographic.fromDegrees(...destination.center);
      if (terrainProvider) {
        try {
          await sampleTerrainMostDetailed(terrainProvider, [point]);
        } catch (error) {
          console.error("Could not sample terrain at the destination", error);
        }
      }

      if (activeWidget.isDestroyed() || pendingDestination !== destination) {
        return;
      }

      const target = Cartesian3.fromRadians(point.longitude, point.latitude, point.height ?? 0);
      locationMarker.position = target;
      locationMarker.show = true;
      positionCamera(target, destination.resolution, camera.heading, -Math.PI / 4);
    };

    if (pendingDestination) {
      void moveToDestination(pendingDestination);
    }

    const edge = PostProcessStageLibrary.isSilhouetteSupported(scene)
      ? PostProcessStageLibrary.createEdgeDetectionStage()
      : undefined;
    const silhouette = edge && scene.postProcessStages.add(PostProcessStageLibrary.createSilhouetteStage([edge]));
    if (silhouette) {
      edge.uniforms.color = Color.fromCssColorString("#0066ff");
      silhouette.enabled = false;
    }

    clearHighlight = () => {
      if (silhouette) {
        edge.selected = [];
        silhouette.enabled = false;
        scene.requestRender();
      }
    };

    const selectFeature = ({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
      const feature: unknown = scene.pick(position);
      const layer =
        feature instanceof Cesium3DTileFeature
          ? props.layers.find(({ id }) => tilesets.get(id)?.tileset === feature.tileset)
          : undefined;
      if (!(feature instanceof Cesium3DTileFeature) || !layer?.is_selectable || !layer.show_in_detail_panel) {
        clearHighlight?.();
        emit("select-feature", null);
        return;
      }

      const properties = Object.fromEntries(
        feature.getPropertyIds().flatMap((name): [string, string | number | boolean][] => {
          const value: unknown = feature.getProperty(name);
          if (value == null) {
            return [];
          }

          return [[name, typeof value === "number" || typeof value === "boolean" ? value : String(value)]];
        }),
      );

      if (silhouette && !layer.disable_highlighted_style) {
        edge.selected = [feature];
        silhouette.enabled = true;
        scene.requestRender();
      } else {
        clearHighlight?.();
      }
      emit("select-feature", { layer, properties });
    };
    activeWidget.screenSpaceEventHandler.setInputAction(selectFeature, ScreenSpaceEventType.LEFT_CLICK);
  } catch (error) {
    if (container.value) {
      console.error("Could not open the 3D map", error);
      message.value = "De 3D-kaart kan niet worden geopend.";
    }
  } finally {
    initializing.value = false;
  }
});

onBeforeUnmount(() => widget.value?.destroy());
</script>

<style scoped>
.preview {
  position: relative;
  flex: 1;
  min-height: 0;
  background-color: #dce4ef;
}

.scene {
  position: absolute;
  inset: 0;
}

.status {
  position: absolute;
  padding: 4px 8px;
  background: var(--color-white);
  bottom: calc(var(--padding-screen) + var(--width-button-large) + 8px);
  left: var(--padding-screen);
  right: calc(var(--padding-screen) + 48px);
  width: fit-content;
  border-radius: var(--radius-normal);
}
</style>
