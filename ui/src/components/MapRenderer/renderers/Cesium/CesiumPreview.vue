<template>
  <section class="preview" aria-label="3D-kaart">
    <div ref="container" class="scene"></div>
    <p v-if="loading || message" class="status" role="status">{{ message || "3D-kaartlagen worden geladen…" }}</p>
  </section>
</template>

<script setup lang="ts">
import type { CesiumWidget } from "cesium";
import type { ILayer } from "@/types/layer";
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{ layers: ILayer[] }>();
const container = ref<HTMLDivElement | null>(null);
const loading = ref(true);
const message = ref("");
let widget: CesiumWidget | undefined;

onMounted(async () => {
  try {
    // Vite serves the assets on a different origin from Django during development.
    Object.assign(globalThis, { CESIUM_BASE_URL: new URL(`${import.meta.env.BASE_URL}cesium/`, import.meta.url).href });
    await import("cesium/Build/Cesium/Widgets/widgets.css");
    const { Cartesian3, Cesium3DTileset, CesiumWidget, Color, HeadingPitchRange, Matrix4 } = await import("cesium");

    if (!container.value) {
      return;
    }

    widget = new CesiumWidget(container.value, {
      baseLayer: false,
      scene3DOnly: true,
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
      showRenderLoopErrors: false,
    });
    widget.scene.globe.baseColor = Color.fromCssColorString("#dce4ef");
    widget.scene.renderError.addEventListener((_scene, error) => {
      console.error("Could not render the Cesium scene", error);
      message.value = "De 3D-kaart kan niet worden weergegeven.";
    });

    // Start over central Amsterdam at a scale where individual buildings are visible.
    widget.camera.lookAt(Cartesian3.fromDegrees(4.8952, 52.3708, 50), new HeadingPitchRange(0, -Math.PI / 4, 850));
    widget.camera.lookAtTransform(Matrix4.IDENTITY);

    const activeWidget = widget;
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

onBeforeUnmount(() => widget?.destroy());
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
