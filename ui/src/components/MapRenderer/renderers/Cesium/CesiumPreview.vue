<template>
  <section class="preview" aria-label="3D-kaart">
    <div ref="container" class="scene"></div>
    <div v-if="loading || message || baseLayerMessage || terrainMessage" class="status" role="status">
      <div v-if="loading || message">{{ message || "3D-kaartlagen worden geladen…" }}</div>
      <div v-if="baseLayerMessage">{{ baseLayerMessage }}</div>
      <div v-if="terrainMessage">{{ terrainMessage }}</div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CesiumWidget, ImageryLayer, TerrainProvider } from "cesium";
import type { ILayer } from "@/types/layer";
import type { IGlobeView } from "@/types/map";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { createImageryProvider } from "./imagery";

const terrainUrl =
  "https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/digitaalterreinmodel/quantized-mesh/";
const props = defineProps<{ layers: ILayer[]; baseLayer?: ILayer | null; initialView: IGlobeView }>();
const container = ref<HTMLDivElement | null>(null);
const loading = ref(true);
const message = ref("");
const baseLayerMessage = ref("");
const terrainMessage = ref("");
const widget = shallowRef<CesiumWidget>();
let baseImageryLayer: ImageryLayer | undefined;
let readPosition: (() => IGlobeView | undefined) | undefined;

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

defineExpose({ getPosition: () => readPosition?.() });

onMounted(async () => {
  try {
    // Vite serves the assets on a different origin from Django during development.
    Object.assign(globalThis, { CESIUM_BASE_URL: new URL(`${import.meta.env.BASE_URL}cesium/`, import.meta.url).href });
    await import("cesium/Build/Cesium/Widgets/widgets.css");
    const {
      Cartesian2,
      Cartesian3,
      Cartographic,
      Cesium3DTileset,
      CesiumTerrainProvider,
      CesiumWidget,
      Color,
      HeadingPitchRange,
      Math: CesiumMath,
      Matrix4,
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
    const { camera, canvas } = activeWidget;
    const pixelSize = (distance: number) =>
      camera.frustum.getPixelDimensions(canvas.clientWidth, canvas.clientHeight, distance, 1, new Cartesian2()).y;

    camera.lookAt(
      Cartesian3.fromRadians(center.longitude, center.latitude, center.height ?? 0),
      new HeadingPitchRange(0, -Math.PI / 4, props.initialView.resolution / pixelSize(1)),
    );
    camera.lookAtTransform(Matrix4.IDENTITY);

    readPosition = () => {
      const screenCenter = new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2);
      const ray = camera.getPickRay(screenCenter);
      const terrainPoint = ray && activeWidget.scene.globe.pick(ray, activeWidget.scene);
      const target = terrainPoint ?? camera.pickEllipsoid(screenCenter);
      if (!target) {
        return;
      }

      const { longitude, latitude } = Cartographic.fromCartesian(target);
      return {
        center: [CesiumMath.toDegrees(longitude), CesiumMath.toDegrees(latitude)],
        resolution: pixelSize(Cartesian3.distance(camera.positionWC, target)),
      };
    };

    await Promise.all(
      props.layers.map(async ({ url, title }) => {
        try {
          const tileset = await Cesium3DTileset.fromUrl(url);
          if (activeWidget.isDestroyed()) {
            tileset.destroy();
            return;
          }

          tileset.tileFailed.addEventListener((error) => {
            console.error("Could not load a 3D tile", error);
            message.value ||= `Een deel van ${title} kon niet worden geladen.`;
          });
          activeWidget.scene.primitives.add(tileset);
          activeWidget.scene.requestRender();
        } catch (error) {
          if (!activeWidget.isDestroyed()) {
            console.error("Could not load the 3D Tiles layer", error);
            message.value ||= `${title} kon niet worden geladen.`;
          }
        }
      }),
    );
  } catch (error) {
    if (container.value) {
      console.error("Could not open the 3D map", error);
      message.value = "De 3D-kaart kan niet worden geopend.";
    }
  } finally {
    loading.value = false;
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
  top: var(--padding-screen);
  left: var(--padding-screen);
  right: var(--padding-screen);
  width: fit-content;
  border-radius: var(--radius-normal);
}
</style>
