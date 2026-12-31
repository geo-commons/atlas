<template>
  <li class="layer-wrapper">
    <ExpandButton :title="layer.title" :is-open="isOpen" @show-content="onToggleOpen">
      <template #button>
        <Tag
          v-if="is3DTilesLayer"
          value="3D"
          class="tw-mx-1.5 tw-shrink-0 tw-self-center !tw-px-1.5 !tw-py-0 !tw-text-xs"
        />
      </template>
      <template #header>
        <div v-if="!sortLayers" class="tw-flex tw-items-center">
          <div v-if="showTransparencyControl" class="opacity-wrapper">
            <input
              v-if="showSlider"
              id="opacity"
              class="opacity-slider"
              type="range"
              name="opacity"
              min="0"
              max="100"
              step="10"
              :aria-label="`Transparantie van laag ${layer.title} instellen`"
              :value="layer.opacity * 100"
              @change="(e) => changeLayerOpacity(layer.id, e.target.value / 100)"
            />
            <button
              v-tippy
              class="iconbutton __xs __round"
              :class="{ isActive: showSlider }"
              content="Transparantie"
              aria-label="Toon transparantie schuifregelaar"
              @click="toggleSlider"
            >
              <OpacityIcon />
            </button>
            <input
              :id="`${layer.id}-opacity`"
              class="opacity-input"
              type="number"
              :name="`${layer.id}-opacity`"
              :aria-label="`Transparantie van laag ${layer.title} instellen`"
              min="0"
              max="100"
              step="10"
              :value="layer.opacity * 100"
              @change="(e) => changeLayerOpacity(layer.id, e.target.value / 100)"
            />
          </div>
          <button
            v-if="showSelectableControl"
            v-tippy="{ placement: 'right' }"
            class="iconbutton __xs __round"
            :content="selectionButtonLabel"
            :aria-label="selectionButtonLabel"
            @click="toggleLayerSelectable"
          >
            <SelectableIcon v-if="layer.is_selectable" class="icon __smedium" />
            <SelectableDisabledIcon v-else class="icon __smedium" />
          </button>
          <LayerInfo v-if="showInformationControl" :layer="layer" :show-always="true" />
          <button
            v-if="layerIsClosable"
            v-tippy="{ placement: 'right' }"
            class="iconbutton __xs __round"
            content="Sluit"
            aria-label="Sluit laag"
            :data-testid="`visible-layer-close-${layer.id}`"
            @click="toggleLayer"
          >
            <CloseCircleIcon />
          </button>
        </div>
        <div
          v-else
          class="tw-flex tw-items-center"
          :class="index === visibleLayers.length - 1 ? 'extra-padding-right' : ''"
        >
          <button
            v-show="index > 0"
            v-tippy="{ placement: 'right' }"
            class="iconbutton __xs __round"
            content="Verplaats kaartlaag naar boven"
            aria-label="Verplaats kaartlaag naar boven"
            @click="changeLayerOrder('up')"
          >
            <ArrowUpIcon class="icon __small" />
          </button>
          <button
            v-show="index < visibleLayers.length - 1"
            v-tippy="{ placement: 'right' }"
            class="iconbutton __xs __round"
            content="Verplaats kaartlaag naar beneden"
            aria-label="Verplaats kaartlaag naar beneden"
            @click="changeLayerOrder('down')"
          >
            <ArrowDownIcon class="icon __small" />
          </button>
        </div>
      </template>

      <template #default>
        <div class="content">
          <img
            v-if="layerHasLegend && !legendJson"
            :src="layer.legend_url ? layer.legend_url : legendImage"
            class="legend"
            :alt="`Legenda voor laag ${layer.title}`"
          />
          <div v-if="layerHasLegend && legendJson" class="tw-flex tw-flex-col tw-gap-2">
            <div v-for="legendField in legendJson" :key="legendField.name">
              <div v-if="legendField.filter" class="tw-flex tw-flex-row tw-items-start tw-gap-2">
                <Checkbox
                  v-model="selectedLegendFilters"
                  :input-id="legendField.name"
                  :value="legendField.filter"
                  @update:model-value="updateLegendFilters"
                />
                <label :for="legendField.name" class="tw-flex tw-flex-row tw-items-start tw-gap-2">
                  <img :src="getLegendFieldImage(legendField.name)" />{{
                    legendField.title ? legendField.title : legendField.name
                  }}
                </label>
              </div>
              <div v-else>
                <div class="tw-flex tw-flex-row tw-items-start tw-gap-2">
                  <img :src="getLegendFieldImage(legendField.name)" />{{
                    legendField.title ? legendField.title : legendField.name
                  }}
                </div>
              </div>
            </div>
          </div>
          <span v-if="!layerHasLegend && !legendJson">Geen legenda beschikbaar</span>
          <span v-if="errorLoadingLegend">Kan de legenda niet laden</span>
        </div>
      </template>
    </ExpandButton>
  </li>
</template>

<script>
import { mapState } from "pinia";
import Tag from "openvue/tag";
import ExpandButton from "./ExpandButton";
import LayerInfo from "./LayerInfo";
import ArrowUpIcon from "../assets/icons/arrow-up-icon.svg";
import ArrowDownIcon from "../assets/icons/arrow-down-icon.svg";
import CloseCircleIcon from "../assets/icons/close-circle-icon.svg";
import OpacityIcon from "../assets/icons/opacity-icon.svg";
import SelectableIcon from "../assets/icons/selectable-icon.svg";
import SelectableDisabledIcon from "../assets/icons/selectable-disabled-icon.svg";
import { useGlobalStore } from "@/stores";
import { useMapStore } from "@/stores/map_store";
import { fetchLegendImage } from "@/utils/legend-utils";
import { getFetchParameters, layerRequiresAuthentication } from "@/utils/auth";
import { ELayerTypes } from "@/types/layer";
import { ELayerFilterSource } from "@/types/mapStore";

const SELECTABLE_3D_LAYER_TYPES = [
  ELayerTypes.TILES_3D,
  ELayerTypes.WFS,
  ELayerTypes.WMS,
  ELayerTypes.WMS_WFS,
  ELayerTypes.WMTS,
];

export default {
  name: "VisibleLayer",
  components: {
    ExpandButton,
    LayerInfo,
    Tag,
    ArrowUpIcon,
    ArrowDownIcon,
    CloseCircleIcon,
    OpacityIcon,
    SelectableIcon,
    SelectableDisabledIcon,
  },
  props: {
    layer: Object,
    is3DViewActive: Boolean,
    layerIsClosable: Boolean,
    layerOpacityIsChangable: Boolean,
    position: Object,
    isOpen: Boolean,
    user: Object,
    mapId: String,
    sortLayers: Boolean,
    index: Number,
    showTransparencyInLegend: {
      type: Boolean,
      default: true,
    },
    showNotSelectableInLegend: {
      type: Boolean,
      default: true,
    },
    showInformationInLegend: {
      type: Boolean,
      default: true,
    },
  },
  emits: ["toggle-is-open"],
  data() {
    return {
      showSlider: false,
      store: null,
      errorLoadingLegend: false,
      legendImage: null,
      legendJson: null,
      selectedLegendFilters: [],
    };
  },
  computed: {
    ...mapState(useGlobalStore, { configuredLayers: "layers" }),
    layerHasLegend() {
      return (
        this.layer.source_type === ELayerTypes.WMS ||
        this.layer.source_type === ELayerTypes.WMS_WFS ||
        this.layer.source_type === ELayerTypes.WMTS ||
        this.layer.legend_url
      );
    },
    visibleLayers() {
      return this.store ? this.store.visibleLayers : [];
    },
    is3DTilesLayer() {
      return this.layer.source_type === ELayerTypes.TILES_3D;
    },
    is3DLayerIn2DView() {
      return !this.is3DViewActive && this.is3DTilesLayer;
    },
    showTransparencyControl() {
      return !this.is3DLayerIn2DView && this.layerOpacityIsChangable && this.showTransparencyInLegend;
    },
    selectionButtonLabel() {
      return this.layer.is_selectable ? "Laag niet selecteerbaar maken" : "Laag selecteerbaar maken";
    },
    isSelectableByDefault() {
      return this.configuredLayers.some((layer) => layer.id === this.layer.id && layer.is_selectable);
    },
    /** Shows the selection control for layers that can return details in this view. */
    showSelectableControl() {
      return (
        this.isSelectableByDefault &&
        !this.is3DLayerIn2DView &&
        this.showNotSelectableInLegend &&
        (!this.is3DViewActive || SELECTABLE_3D_LAYER_TYPES.includes(this.layer.source_type))
      );
    },
    showInformationControl() {
      return this.showInformationInLegend;
    },
  },
  watch: {
    async position(position, oldPosition) {
      if (position.zoom !== oldPosition.zoom && this.layerHasLegend) {
        await this.setLegend();
      }
    },
  },
  async mounted() {
    if (this.layerHasLegend) {
      await this.setLegend();
    }
  },
  created() {
    this.store = useMapStore(this.mapId);

    this.store.$subscribe((_, state) => {
      // Legend checkboxes only represent legend filters.
      // When panel/search filters take over, clear the local checkbox state immediately.
      const layerFilter = state.layerFilters[this.layer.id];

      if (layerFilter?.source === ELayerFilterSource.Legend) {
        this.selectedLegendFilters = layerFilter.legendFilters || [];
        return;
      }

      if (!layerFilter || layerFilter.source === ELayerFilterSource.Panel) {
        this.selectedLegendFilters = [];
      }
    });
  },
  methods: {
    fetchLegendImage,
    toggleSlider() {
      this.showSlider = !this.showSlider;
    },
    changeLayerOpacity(layerId, opacity) {
      this.store.setLayerOpacity({ selectedLayerId: layerId, opacity: opacity });
    },
    toggleLayer() {
      // Make sure to restore is_selectable to its initial value.
      if (this.isSelectableByDefault && !this.layer.is_selectable) {
        this.toggleLayerSelectable();
      }
      this.store.toggleLayer({ selectedLayerId: this.layer.id, is_visible: false });
    },
    toggleLayerSelectable() {
      this.store.toggleLayerisSelectable({ selectedLayerId: this.layer.id, is_selectable: !this.layer.is_selectable });
    },
    async fetchLegendAsJson() {
      const params = new URLSearchParams({
        SERVICE: "WMS",
        VERSION: "1.1.1",
        REQUEST: "GetLegendGraphic",
        FORMAT: "application/json",
        LAYER: this.layer.name,
        STYLE: this.layer.server_style || "",
      });

      const url = new URL(this.layer.url);

      if (params) {
        url.search = params.toString();
      }

      const fetchParams = layerRequiresAuthentication(this.layer) ? getFetchParameters(this.layer, this.user) : {};

      try {
        const result = await fetch(url, fetchParams);
        if (result.ok) {
          const data = await result.json();
          return data?.Legend?.[0]?.rules || [];
        }
      } catch (e) {
        console.error(e);
      }

      return false;
    },
    getLegendFieldImage(rule) {
      const params = new URLSearchParams({
        SERVICE: "WMS",
        VERSION: "1.1.1",
        REQUEST: "GetLegendGraphic",
        FORMAT: "image/png",
        LAYER: this.layer.name,
        RULE: rule,
      });

      const url = `${this.layer.url}?${params.toString()}`;

      return url;
    },
    async setLegend() {
      if (this.layer.is_filterable_in_legend) {
        const result = await this.fetchLegendAsJson();

        if (result) {
          this.legendJson = result;
          this.selectedLegendFilters = this.store.layerFilters[this.layer.id]?.legendFilters || [];
          return;
        }
      }

      try {
        const legendImageResult = await this.fetchLegendImage(this.layer, this.position, this.user);

        if (legendImageResult) {
          this.legendImage = legendImageResult.url;
          this.errorLoadingLegend = legendImageResult.error;
        }
      } catch (e) {
        console.error(e);
      }
    },
    updateLegendFilters() {
      this.store.updateLegendFiltersForLayer(this.layer.id, this.selectedLegendFilters);
    },
    changeLayerOrder(direction) {
      this.store.changeLayerOrder({ selectedLayerId: this.layer.id, direction: direction });
    },
    onToggleOpen(isOpen) {
      this.$emit("toggle-is-open", { layerId: this.layer.id, isOpen });
    },
  },
};
</script>

<style scoped>
.layer-wrapper:not(:last-child) {
  border-bottom: 1px solid var(--color-grey-50);
}

.opacity-wrapper {
  display: flex;
  align-items: center;
}

.opacity-input {
  width: 22px;
  flex-shrink: 0;
  padding: 0;
  font-size: 12px;
  font-weight: var(--font-weight-bold);
}

.opacity-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.opacity-input[type="number"] {
  -moz-appearance: textfield;
}

.opacity-slider {
  flex-shrink: 0;
  width: 80px;
  margin: 0;
}

.content {
  padding: 4px 8px 4px;
  overflow-x: auto;
}

.legend {
  display: block;
  max-width: calc(100vw - (var(--padding-screen) * 3) - var(--width-button-normal));
  height: auto;
}

input[type="number"] {
  border: none;
}

.extra-padding-right {
  padding-right: 24px;
}
</style>
