<template>
  <section class="preview" aria-label="3DBAG LoD2.2 in 3D">
    <div ref="container" class="scene"></div>
    <p v-if="loading || message" class="status" role="status">{{ message || "3DBAG wordt geladen…" }}</p>
  </section>
</template>

<script setup lang="ts">
import type { CesiumWidget } from "cesium";
import { onBeforeUnmount, onMounted, ref } from "vue";

const tilesetUrl = "https://data.3dbag.nl/v20250903/cesium3dtiles/lod22/tileset.json";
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

    const tileset = await Cesium3DTileset.fromUrl(tilesetUrl);

    if (widget.isDestroyed()) {
      tileset.destroy();
      return;
    }

    widget.scene.primitives.add(tileset);
    tileset.tileFailed.addEventListener((error) => {
      console.error("Could not load a 3DBAG tile", error);
      message.value ||= "Een deel van 3DBAG kon niet worden geladen.";
    });
    widget.scene.requestRender();
  } catch (error) {
    if (container.value) {
      console.error("Could not open the 3DBAG preview", error);
      message.value = widget ? "3DBAG kon niet worden geladen." : "De 3D-kaart kan niet worden geopend.";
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
