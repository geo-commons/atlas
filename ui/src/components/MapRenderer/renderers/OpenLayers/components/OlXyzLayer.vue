<template>
  <div v-if="false"></div>
</template>

<script>
import TileLayer from "ol/layer/Tile";
import Projection from "ol/proj/Projection";
import XYZSource from "ol/source/XYZ";

const rdProjection = new Projection({
  code: "EPSG:28992",
  units: "m",
});

export default {
  name: "OlXyzLayer",
  inject: ["map"],
  props: {
    id: String,
    name: String,
    url: String,
    layer: String,
    projection: String,
    isVisible: Boolean,
    opacity: Number,
    zIndex: Number,
    minZoom: Number,
    maxZoom: Number,
  },
  watch: {
    url(value) {
      this.source.setUrl(value);
    },
    name(value) {
      this.tileLayer.set("name", value);
    },
    isVisible(value) {
      this.tileLayer.set("visible", value);
    },
    opacity(value) {
      this.tileLayer.set("opacity", value);
    },
  },
  created() {
    this.source = new XYZSource({
      url: this.url,
      projection: this.projection === "EPSG:3857" ? this.projection : rdProjection,
      minZoom: this.minZoom ? this.minZoom - 1 : undefined,
      maxZoom: this.maxZoom ? this.maxZoom : undefined,
    });

    // Cesium can only draw Web Mercator XYZ tiles; other grids stay 2D only.
    if (this.projection !== "EPSG:3857") {
      this.source.set("olcs_skip", true);
    }

    this.tileLayer = new TileLayer({
      id: this.id,
      name: this.name,
      visible: this.isVisible,
      opacity: this.opacity,
      zIndex: this.zIndex,
      source: this.source,
    });

    this.map.addLayer(this.tileLayer);
  },
  unmounted() {
    this.map.removeLayer(this.tileLayer);
  },
};
</script>

<style scoped></style>
