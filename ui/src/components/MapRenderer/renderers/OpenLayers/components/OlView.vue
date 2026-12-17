<template>
  <div v-if="false"></div>
</template>

<script>
import Projection from "ol/proj/Projection";
import { getPointResolution } from "ol/proj";
import View from "ol/View";

const DEFAULT_DPI = 25.4 / 0.28;

const rdProjection = new Projection({
  code: "EPSG:28992",
  units: "m",
});

export default {
  name: "OlView",
  inject: ["map"],
  props: {
    position: Object,
    padding: Array,
    isVisible: Boolean,
    tool: String,
    show3d: Boolean,
  },
  emits: ["position-changed", "view-navigated"],
  watch: {
    position(value, oldValue) {
      if (value.source === "ol-view") {
        return;
      }

      const view = this.map.getView();

      const centerChanged =
        !oldValue?.center || value.center?.[0] !== oldValue.center[0] || value.center?.[1] !== oldValue.center[1];

      if (centerChanged) {
        view.setCenter(value.center);
      }

      if (value.zoom !== oldValue.zoom) {
        if (value.animate) {
          if (this.show3d && view.getAnimating()) {
            view.cancelAnimations();
          }
          view.animate(
            {
              zoom: value.zoom,
              duration: value.animateFast ? 300 : 1500,
            },
            this.sync3DAfterAnimation,
          );
          return;
        }

        view.setZoom(value.zoom);
      }

      if (this.show3d && value.source !== "map" && (centerChanged || value.zoom !== oldValue.zoom)) {
        // Send the new view to Cesium even if it just updated the OpenLayers view.
        this.$emit("view-navigated");
      }
    },
    padding: {
      handler(value) {
        const view = this.map.getView();
        view.setProperties({ padding: value });
      },
      deep: true,
    },
  },
  mounted() {
    this.view = new View({
      projection: rdProjection,
      // OL-Cesium stores the camera heading here. The 2D map has no rotation interaction.
      constrainRotation: false,
      center: this.position.center,
      zoom: this.position.zoom,
      padding: this.padding,
    });

    this.map.setView(this.view);

    this.map.on("moveend", () => {
      const view = this.map.getView();

      const resolution = getPointResolution(
        this.view.getProjection(),
        this.view.getResolution(),
        this.view.getCenter(),
      );

      const mpu = this.view.getProjection().getMetersPerUnit();
      const inchesPerMeter = 1000 / 25.4;
      this.scale = parseFloat(resolution.toString()) * mpu * inchesPerMeter * DEFAULT_DPI;

      this.$emit("position-changed", {
        ...this.position,
        center: view.getCenter(),
        zoom: view.getZoom(),
        extent: view.calculateExtent(this.map.getSize()),
        flyTo: false, // reset fly to
        source: "ol-view",
      });
    });

    this.map.on("singleclick", (e) => {
      if (this.show3d || this.tool !== "") {
        return;
      }

      this.$emit("position-changed", {
        ...this.position,
        marker: e.coordinate,
        source: "map",
      });
    });
  },
  methods: {
    /**
     * Asks Cesium to use the final view when an OpenLayers animation ends.
     *
     * @param completed - Whether the animation finished without being stopped.
     */
    sync3DAfterAnimation(completed) {
      if (completed && this.show3d && !this.view.getAnimating()) {
        this.$emit("view-navigated");
      }
    },
    /**
     * Fits the OpenLayers view and shares the final view with Cesium in 3D.
     *
     * @param geometryOrExtent - The shape or map bounds to fit.
     * @param options - OpenLayers fit options, including the animation and its callback.
     */
    fit(geometryOrExtent, options) {
      if (this.show3d && options?.duration !== undefined) {
        if (this.view.getAnimating()) {
          this.view.cancelAnimations();
        }
        this.view.fit(geometryOrExtent, {
          ...options,
          callback: (completed) => {
            this.sync3DAfterAnimation(completed);
            options.callback?.(completed);
          },
        });
        return;
      }

      this.view.fit(geometryOrExtent, options);
      if (this.show3d) {
        this.$emit("view-navigated");
      }
    },
  },
};
</script>

<style scoped></style>
