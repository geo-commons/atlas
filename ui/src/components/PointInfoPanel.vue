<template>
  <SidePanel
    initial-size-medium
    :initial-size-large="panelExpanded"
    :show-panel="showPanel"
    class="point-info-panel"
    @expand-side-panel="$emit('expanded-info-panel', $event)"
  >
    <template #search>
      <div class="info-panel-header">
        <div class="search-query">
          <h1 v-if="showAddressInPointInfoPanel && searchQuery.title">{{ searchQuery.title }}</h1>
          <div class="coordinate-wrapper">
            <h1 v-if="!showAddressInPointInfoPanel || !searchQuery.title">{{ searchQuery.coordinates }}</h1>
            <h4 v-else>{{ searchQuery.coordinates }}</h4>
            <tippy
              placement="bottom-start"
              theme="popover"
              trigger="click"
              :distance="8"
              :delay="[0, 0]"
              :a11y="null"
              :interactive="true"
            >
              <button
                v-tippy
                class="iconbutton __round show-on-hover"
                content="Toon EPSG:4326 projectie"
                aria-label="Toon EPSG:4326 projectie"
              >
                <marker-icon class="icon __small __marker" />
              </button>
              <template #content>
                <div class="container">
                  <div class="heading">
                    <h3 class="title">EPSG:4326 projectie (WGS 84)</h3>
                  </div>
                  <div class="property">
                    {{ searchQuery.coordEPSG4326 }}
                  </div>
                </div>
              </template>
            </tippy>
            <button
              v-tippy="{ hideOnClick: false }"
              class="iconbutton __round show-on-hover"
              :content="copyButtonText"
              aria-label="Kopieer coördinaten"
              @click="copyCoordinates"
            >
              <i class="pi pi-copy"></i>
            </button>
          </div>
        </div>
        <button
          ref="closeButton"
          v-tippy="{ placement: 'right' }"
          class="iconbutton __normal __outline"
          type="button"
          content="Sluit paneel"
          aria-label="Sluit paneel"
          @click="closeInfoPanel"
        >
          <close-icon class="icon" />
        </button>
      </div>
    </template>

    <template #default>
      <div class="tw-pb-4">
        <FeatureInfoDetails v-if="selectedFeatureDetails" :feature="selectedFeatureDetails" @back="returnToOverview" />
        <RelatedTableDetails
          v-for="(step, index) in history"
          v-show="index === history.length - 1"
          :key="index"
          :navigation-depth="index + 1"
          :back-label="index ? 'Terug naar ' + history[index - 1].selection.label : 'Terug naar overzicht'"
          :selected-related-table-attributes="step.selection"
          :position="position"
          @back="returnToDepth(index)"
          @select-related-table-object="onSelectRelatedTableObject"
          @close-related-table-details="returnToDepth(0)"
        />
        <FeatureInfo
          v-for="visibleLayer in visibleLayers"
          v-show="!selectedFeatureDetails && !history.length"
          :key="visibleLayer.id"
          :is-open="true"
          :layer="visibleLayer"
          :tileset-properties="visibleLayer.id === tilesetFeature?.layer.id ? tilesetFeature.properties : null"
          :map-id="mapId"
          :position="position"
          :config="config"
          :atlas-features="features"
          :can-select-feature="canSelectFeature"
          :selected-features="selectedFeatures"
          @show-feature-on-map="showFeatureOnMap"
          @set-position="setPosition"
          @on-fit="onFit"
          @select-feature="selectFeature"
          @select-feature-details="onSelectFeatureDetails"
          @select-related-table-object="onSelectRelatedTableObject"
        />
      </div>
    </template>
  </SidePanel>
</template>

<script>
import { focusAfterUpdate, useRelatedTableHistory } from "@/composables/useRelatedTableHistory";
import SidePanel from "./SidePanel";
import FeatureInfoDetails from "./FeatureInfoDetails.vue";
import FeatureInfo from "./FeatureInfo";
import CloseIcon from "@/assets/icons/close-icon.svg";
import MarkerIcon from "@/assets/icons/marker-icon.svg";
import { Tippy } from "vue-tippy";
import { useGlobalStore } from "@/stores";
import { mapStores } from "pinia";
import { useMapStore } from "@/stores/map_store";
import RelatedTableDetails from "@/components/related-tables/RelatedTableDetails.vue";

export default {
  name: "PointInfoPanel",
  components: {
    RelatedTableDetails,
    Tippy,
    MarkerIcon,
    CloseIcon,
    SidePanel,
    FeatureInfo,
    FeatureInfoDetails,
  },
  props: {
    position: Object,
    config: Object,
    features: Object,
    canSelectFeature: Boolean,
    showPanel: Boolean,
    tilesetFeature: Object,
    panelExpanded: Boolean,
    mapId: String,
    selectedFeatures: {
      type: Array,
      default: () => [],
    },
  },
  emits: ["expanded-info-panel", "set-position", "on-fit", "show-feature-on-map", "select-feature"],
  setup: useRelatedTableHistory,
  data() {
    return {
      selectedFeatureDetails: null,
      overviewButton: null,
      copyButtonText: "Kopieer coördinaten",
      mapStore: null,
    };
  },
  computed: {
    ...mapStores(useGlobalStore),
    visibleLayers() {
      const layers = this.mapStore ? this.mapStore.visibleLayersForDetailPanel : [];
      if (!this.tilesetFeature) {
        return layers;
      }

      return [this.tilesetFeature.layer, ...layers.filter((layer) => layer.id !== this.tilesetFeature.layer.id)];
    },
    showAddressInPointInfoPanel() {
      return this.config?.features?.showAddressInPointInfoPanel !== false;
    },
    searchQuery: {
      get() {
        return this.globalStore.searchQuery ?? {};
      },
      set(value) {
        this.globalStore.setSearchQuery({ title: value, coordinates: null });
      },
    },
  },
  watch: {
    tilesetFeature() {
      this.resetDetails();
    },
    searchQuery(newValue, oldValue) {
      // When user selects a different point on the map we need to reset the selected feature details and the related table details.
      if (newValue.coordinates !== oldValue.coordinates) {
        this.resetDetails();
      }
    },
  },
  mounted() {
    this.mapStore = useMapStore(this.mapId);
  },
  methods: {
    /** Receive keyboard focus when a list selection replaces the list with this panel. */
    focusCloseButton() {
      this.$refs.closeButton?.focus();
    },
    closeInfoPanel() {
      this.searchQuery = "";
      this.resetDetails();
      this.$emit("set-position", { ...this.position, marker: null });
    },
    showFeatureOnMap(feature, layer) {
      this.$emit("show-feature-on-map", feature, layer);
    },
    onFit(value) {
      this.$emit("on-fit", value);
    },
    setPosition(value) {
      this.$emit("set-position", value);
    },
    onSelectFeatureDetails(feature, button) {
      this.overviewButton = button;
      this.selectedFeatureDetails = feature;
    },
    onSelectRelatedTableObject(attributes, button) {
      if (attributes) this.openDetails(attributes, button);
    },
    resetDetails() {
      this.overviewButton = null;
      this.selectedFeatureDetails = null;
      this.history = [];
    },
    returnToOverview() {
      const button = this.overviewButton;
      this.resetDetails();
      return focusAfterUpdate(button);
    },
    copyCoordinates() {
      navigator.clipboard
        .writeText(this.searchQuery.coordinates)
        .then(() => {
          this.copyButtonText = "Gekopieerd";
          setTimeout(() => {
            this.copyButtonText = "Kopieer coördinaten";
          }, 2000);
        })
        .catch((err) => {
          console.error("Failed to copy coordinates:", err);
        });
    },
    selectFeature(geometry) {
      this.$emit("select-feature", geometry);
    },
  },
};
</script>

<style scoped>
h1 {
  font-size: var(--font-size-normal);
  margin-bottom: 2px;
  margin-top: 0;
}

h4 {
  margin: 0;
  font-weight: var(--font-weight-normal);
}

.point-info-panel :deep(.header) {
  border-bottom: 1px solid var(--color-grey-60);
  padding-bottom: var(--padding-screen);
}

.search-query {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  flex-grow: 1;
}

.coordinate-wrapper {
  display: flex;
  font-size: var(--font-size-small);
  align-items: center;
  gap: 4px;
}

.info-panel-header {
  display: flex;
  justify-content: space-between;
  width: 100%;
  gap: 4px;
}

@media (min-width: 576px) {
  .info-panel-header {
    margin-top: 0;
  }
}

.search-query:not(:hover):not(:focus-within) .show-on-hover {
  opacity: 0;
  pointer-events: none;
}

.container {
  font-weight: normal;
  text-align: left;
}

.heading {
  padding: 8px;
  text-align: center;
  border-bottom: 1px solid var(--color-grey-60);
}

.title {
  margin: 0;
  font-size: var(--font-size-normal);
  font-weight: var(--font-weight-normal);
}

.property {
  padding: 8px;
  display: flex;
  flex-direction: column;
  font-weight: var(--font-weight-normal);
}
</style>
