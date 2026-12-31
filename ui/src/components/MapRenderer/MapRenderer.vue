<template>
  <Toast position="bottom-center" />
  <div id="map-container" class="map-frame" :class="{ portalHeader: !isEmbed && config.features.portal }">
    <div ref="mapContainer" class="map-container" :class="{ showInfoPanel, showDataPanel }" :style="computedStyle">
      <div class="renderer-container">
        <ConfirmPopup group="templating">
          <template #message="slotProps">
            <div class="tw-px-4">
              <i :class="slotProps.message.icon" class=""></i>
              <p>{{ slotProps.message.message }}</p>
            </div>
          </template>
        </ConfirmPopup>
        <Splitter
          v-if="!isEmbed && (panoramaViewers.length > 0 || obliqueViewers.length > 0)"
          ref="splitter"
          style="height: 100vh"
          layout="vertical"
          @resizeend="onSplitterResizeEnd"
        >
          <SplitterPanel v-if="showPanoramaPanel" class="flex items-center justify-center panorama-splitter">
            <PanoramaPanel
              class="panorama-panel"
              :map-id="mapId"
              :position="position"
              @toggle="togglePanoramaPanel"
              @toggle-full-screen="togglePanoramaPanelFullScreen"
              @position-changed="setPosition"
            />
          </SplitterPanel>
          <SplitterPanel v-if="!showPanoramaPanelFullScreen" class="flex items-center justify-center">
            <OpenLayersRenderer
              ref="map"
              class="renderer in-splitter"
              :position="position"
              :layers="layers"
              :tool="tool"
              :map-id="mapId"
              :selected-area="selectedArea"
              :measured-areas="measuredAreas"
              :highlighted-features="highlightedFeatures"
              :selected-features="selectedFeatures"
              :map-area="mapArea"
              :user="user"
              :config="config"
              :padding="mapPadding"
              :features="features"
              :draw-features="drawFeatures"
              :color="color"
              :stroke-width="strokeWidth"
              :font-size="fontSize"
              :show-compare-slider="compareLayers"
              :show3d="is3DViewActive"
              :visible3-d-layers="visible3DLayers"
              @position-changed="setPosition"
              @tool-used="toolUsed"
              @set-selected-features="setSelectedFeatures"
              @on-fit="(position) => onFit(position)"
              @loading-print-to-pdf="setLoadingPrint"
              @3d-pick="handle3DPick"
              @3d-message="show3DMessage"
              @3d-measurement-change="measurement3D = $event"
            />
          </SplitterPanel>
        </Splitter>
        <OpenLayersRenderer
          v-else
          ref="map"
          class="renderer in-splitter"
          :position="position"
          :layers="layers"
          :tool="tool"
          :map-id="mapId"
          :selected-area="selectedArea"
          :measured-areas="measuredAreas"
          :highlighted-features="highlightedFeatures"
          :selected-features="selectedFeatures"
          :show-compare-slider="compareLayers"
          :map-area="mapArea"
          :user="user"
          :config="config"
          :padding="mapPadding"
          :features="features"
          :draw-features="drawFeatures"
          :color="color"
          :stroke-width="strokeWidth"
          :font-size="fontSize"
          :show3d="is3DViewActive"
          :visible3-d-layers="visible3DLayers"
          @position-changed="setPosition"
          @tool-used="toolUsed"
          @set-selected-features="setSelectedFeatures"
          @on-fit="(position) => onFit(position)"
          @loading-print-to-pdf="setLoadingPrint"
          @3d-pick="handle3DPick"
          @3d-message="show3DMessage"
          @3d-measurement-change="measurement3D = $event"
        />
      </div>
      <AboutPanel
        v-if="!isEmbed && !showPanoramaPanel && showAbout"
        :features="features"
        :about="about"
        :about-title="aboutTitle"
        :thumbnail="thumbnail"
        :show-panel="showAbout"
        @close-side-panel="closeAbout"
        @hide-panel="closeAbout"
        @toggle-modal="toggleModal"
        @toggle-about="toggleAbout"
      />
      <ListPanel
        v-if="showList && layers.length > 0"
        v-show="!is3DViewActive"
        ref="listPanel"
        :map-id="mapId"
        :layer="getSelectedLayer(settings.listLayerId)"
        :selected-area="selectedAreaDataPanel"
        :title-template="settings.title"
        :short-description-template="settings.short_description"
        :user="user"
        @hide-panel="toggleList"
        @show-feature-on-map="showFeatureFromList"
      />
      <FilterPanel
        v-if="showFilters"
        v-show="!is3DViewActive"
        ref="filterPanel"
        :layer="getSelectedLayer(settings.filterLayerId)"
        :facets="settings.facets"
        :user="user"
        :map-id="mapId"
        @hide-panel="toggleFilters"
      />
      <PointInfoPanel
        v-if="!showPanoramaPanel"
        ref="pointInfoPanel"
        :position="position"
        :show-panel="showInfoPanel"
        :tileset-feature="selectedTilesetFeature"
        :user="user"
        :config="config"
        :features="features"
        :can-select-feature="canSelectFeature"
        :map-id="mapId"
        :selected-features="selectedFeatures"
        :panel-expanded="infoPanelExpanded"
        @set-position="navigateToPosition"
        @on-fit="onFit"
        @expanded-info-panel="toggleInfoPanel"
        @select-feature="selectFeature"
        @show-feature-on-map="showFeatureOnMap"
      />
      <DetailPanel
        v-if="!showPanoramaPanel && features.detail"
        :show-panel="selectedFeatures.length > 0 && !editLayerStore.hideOtherPanels"
        :features="selectedFeatures"
        @features-selected="setSelectedFeatures"
      />
      <DataPanel
        v-if="!isEmbed && !showPanoramaPanel"
        ref="dataPanel"
        :layers="dataLayers"
        :position="position"
        :selected-area="selectedAreaDataPanel"
        :show-data-panel="showDataPanel"
        :user="user"
        :map-id="mapId"
        :full-size-window="showDataPanelFullScreen"
        @show-feature-on-map="showFeatureOnMap"
        @toggle-data-panel="toggleDataPanel"
        @toggle-full-side-panel="toggleDataPanelFullScreen"
      />
      <template v-if="!is3DViewActive">
        <AddFeaturePanel
          :user="user"
          :refresh-layer="refreshLayer"
          @set-tool="setTool"
          @set-selected-area="setSelectedArea"
        />
        <EditFeaturePanel :user="user" :refresh-layer="refreshLayer" @set-tool="setTool" />
      </template>

      <CompareLayersPanel
        :map-id="mapId"
        :show-compare-layer-panel="!is3DViewActive && showCompareLayerPanel"
        :layers="wmsWfsAndWMTSLayers"
        @close-panel="closeCompareLayerPanel"
        @stop-compare="stopCompareLayers"
      />
      <TimeSliderPanel
        :map-id="mapId"
        :show-time-slider-panel="!is3DViewActive && mapStore.showTimeSliderPanel"
        :layers="layers"
        @close-panel="closeTimeSliderPanel"
        @disable-time-slider="disableTimeSlider"
      />

      <div v-show="!showDataPanel || !showDataPanelFullScreen" class="ui-container">
        <div class="top-left-panels" :class="{ 'extra-padding': showDataPanel || showInfoPanel }">
          <SearchPanel
            v-if="features.searchbar"
            class="search-panel"
            :position="position"
            :has-visible-data-layers="dataLayers.length > 0 || showDataPanel"
            :features="features"
            :map-id="mapId"
            :show-data-panel="showDataPanel"
            @set-position="navigateToPosition"
            @toggle-data-panel="toggleDataPanel"
          />
          <div class="toggle-buttons" :class="{ 'position-top': !features.searchbar }">
            <div
              v-if="
                features.datapanel && !features.searchbar && (!is3DViewActive || dataLayers.length || showDataPanel)
              "
              class="datapanel-btn-wrapper"
            >
              <DataPanelButton :show-data-panel="showDataPanel" :map-id="mapId" @show-data-panel="toggleDataPanel" />
            </div>
            <PrimaryButton
              v-if="!is3DViewActive && features.list && !showList"
              ref="openList"
              size="large"
              label="Lijst"
              drop-shadow
              @on-button-click="toggleList"
            >
              <ListIcon />
            </PrimaryButton>
            <PrimaryButton
              v-if="!is3DViewActive && features.filters && !showFilters"
              ref="openFilters"
              size="large"
              label="Verfijn"
              drop-shadow
              :badge="countOfActiveSelectedFiltersForLayer"
              @on-button-click="toggleFilters"
            >
              <FilterListIcon />
            </PrimaryButton>
            <PrimaryButton
              v-if="
                !is3DViewActive &&
                features.resetButton &&
                !isEmbed &&
                !hideResetButton &&
                (countOfLayersWithActiveFilters > 0 ||
                  mapStore?.visibleLayers?.length > 0 ||
                  baseLayerChanged ||
                  newDrawing ||
                  selectedArea)
              "
              v-tooltip="'Wis alle filters, lagen, getekende objecten, geselecteerde gebieden en instellingen'"
              size="large"
              label="Herstel"
              drop-shadow
              @on-button-click="confirmResetMap($event)"
            >
              <i class="pi pi-refresh"></i>
            </PrimaryButton>
          </div>
        </div>

        <div class="top-right-panels">
          <ToolsPanel
            v-if="!is3DViewActive && !isEmbed && !showPanoramaPanel"
            :features="features"
            :config="config"
            :draw-features="drawFeatures"
            :removed-draw-features="removedDrawFeatures"
            :tool="tool"
            :user="user"
            :color="color"
            :stroke-width="strokeWidth"
            :font-size="fontSize"
            :map-ref="$refs.map"
            :map-id="mapId"
            @set-tool="setTool"
            @set-selected-area="setSelectedArea"
            @drawing-saved="drawingSaved"
            @clear-draw="clearDrawing"
            @set-interaction="setInteraction"
            @set-color="setColor"
            @set-stroke-width="setStrokeWidth"
            @set-font-size="setFontSize"
          />
          <div v-if="is3DViewActive" class="tools-panel__buttons">
            <div class="tools-panel__button-container">
              <PrimeButton
                v-tippy="{ placement: 'bottom' }"
                unstyled
                type="button"
                icon="pi pi-compass !tw-text-2xl"
                class="tools-panel__button"
                aria-label="Richt naar noorden"
                content="Richt naar noorden"
                @click="reset3DNorth"
              />
            </div>
            <SunAndShadowPanel @change="set3DSunAndShadows" />
            <Measure3DPanel
              v-if="features.measure"
              :measurement="measurement3D"
              @set-enabled="set3DMeasurementEnabled"
            />
          </div>
          <MorePanel
            v-if="features.morepanel && !isEmbed && (is3DViewActive || !showPanoramaPanel)"
            :user="user"
            :is-3d="is3DViewActive"
            :show-disclaimer="config.show_disclaimer"
            @toggle-modal="toggleModal"
            @toggle-about="toggleAbout"
          />
        </div>
        <div
          class="bottom-left-panels"
          :class="{ 'bottom-panels-padding': !is3DViewActive && (compareLayers || mapStore.timeSlider) }"
        >
          <LayersPanel
            v-if="features.layerlist || features.legend"
            :layers="regularLayers"
            :is3-d-view-active="is3DViewActive"
            :layer-tree="layerTree"
            :position="position"
            :user="user"
            :map-id="mapId"
            :show-search-bar="features.layerlistsearch"
            :show-simple-layer-list="features.layerlistsimple"
            :show-toggle-all-layers-in-category="features.show_toggle_all_layers_in_category === true"
            :show-compare-slider="!is3DViewActive && compareLayers"
            :show-toggle-all-layers-in-legend="features.show_toggle_all_layers_in_legend !== false"
            :show-sort-layers-in-legend="!is3DViewActive && features.show_sort_layers_in_legend !== false"
            :show-transparency-in-legend="features.show_transparency_in_legend !== false"
            :show-not-selectable-in-legend="features.show_not_selectable_in_legend !== false"
            :show-information-in-legend="features.show_information_in_legend !== false"
            :layer-panel-collapsed="features.layerPanelCollapsed"
            :is-embed="features.legend && !features.layerlist"
            @on-fit="(layer) => $refs.map.fit(layer)"
            @set-position="navigateToPosition"
          />
        </div>
        <div v-show="!is3DViewActive" class="bottom-center-panels">
          <CompareLayersSlider :map-id="mapId" :show-compare-layer-panel="compareLayers" />
          <TimeSliderSlider :map-id="mapId" :show-time-slider="mapStore.timeSlider" />
        </div>
      </div>

      <transition name="fade">
        <div v-if="!is3DViewActive && (modal === 'embed' || modal === 'print' || modal === 'drawing')">
          <EmbedModal
            v-if="modal === 'embed'"
            :map-id="mapId"
            :layers="layers"
            :position="position"
            @toggle-modal="toggleModal"
          />
          <PrintModal
            v-if="modal === 'print'"
            :loading="loadingPrint"
            @toggle-modal="toggleModal"
            @print-map-to-pdf="printMapToPdf"
          />
          <DrawingModal
            v-if="modal === 'drawing'"
            :layers="layers"
            :position="position"
            :map-id="mapId"
            :drawing-id="drawingId"
            @toggle-modal="toggleModal"
          />
        </div>
      </transition>
      <AlertMessage :alert="alert" />
    </div>
    <div
      v-show="!showDataPanel || !showDataPanelFullScreen"
      class="bottom-right-panels"
      :class="{
        'bottom-panels-padding': !is3DViewActive && (compareLayers || mapStore.timeSlider),
        'above-detail-panel': is3DViewActive && (showDataPanel || showInfoPanel),
      }"
    >
      <Navigation3DHelp v-if="is3DViewActive" :open="showNavigation3DHelp" @update:open="setNavigation3DHelp" />
      <div v-if="features.baselayer" class="bottom-right-buttons">
        <div class="ui-button-wrapper">
          <button
            v-tippy="{ placement: 'left' }"
            class="iconbutton"
            :class="{ isActive: showBaseLayersPanel }"
            content="Basislagen"
            aria-label="Toon basislagen"
            data-testid="toggle-base-layers"
            :aria-expanded="showBaseLayersPanel.toString()"
            aria-controls="baseLayers"
            @click="toggleBaseLayersPanel"
          >
            <MapIcon />
          </button>
        </div>
        <transition name="fade">
          <BaseLayersPanel v-if="showBaseLayersPanel" :map-id="mapId" class="bottom-right-popup" />
        </transition>
      </div>
      <template v-if="!is3DViewActive">
        <div v-if="mapStore.visibleLayersForTimeSliderPanel.length > 0" class="bottom-right-buttons">
          <div class="ui-button-wrapper">
            <button
              v-tippy="{ placement: 'left' }"
              class="iconbutton __inverse"
              :class="{ isActive: mapStore.timeSlider }"
              content="Tijdlijn bekijken"
              aria-label="Tijdlijn bekijken"
              @click="toggleTimeSliderPanel"
            >
              <i class="pi pi-history"></i>
            </button>
          </div>
        </div>
        <div v-if="features.compareLayers" class="bottom-right-buttons">
          <div class="ui-button-wrapper">
            <button
              v-tippy="{ placement: 'left' }"
              class="iconbutton __inverse"
              :class="{ isActive: compareLayers }"
              content="Vergelijk kaartlagen"
              aria-label="Vergelijk kaartlagen"
              @click="toggleCompareLayerPanel"
            >
              <CompareLayersIcon />
            </button>
          </div>
        </div>
        <div
          v-if="features.panoramaViewers && !isEmbed && (panoramaViewers.length > 0 || obliqueViewers.length > 0)"
          class="bottom-right-buttons"
        >
          <div class="ui-button-wrapper">
            <button
              v-if="panoramaViewers.length > 0"
              v-tippy="{ placement: 'left' }"
              class="iconbutton __inverse"
              :class="{ isActive: showPanoramaPanel }"
              content="Rondkijkfoto"
              aria-label="Toon rondkijkfoto"
              @click="togglePanoramaPanel"
            >
              <PanoramaIcon class="icon" />
            </button>
            <a
              v-if="obliqueViewers.length > 0"
              v-tippy="{ placement: 'left' }"
              :href="obliqueViewerUrl"
              target="_blank"
              rel="nofollow"
              class="iconbutton"
              content="Obliekfoto"
              aria-label="Toon obliekfoto"
            >
              <ObliqueIcon />
            </a>
          </div>
        </div>
      </template>
      <GeoLocationButton v-if="features.gps" @set-position="navigateToPosition" />
      <div v-if="canUse3DView" class="ui-button-wrapper">
        <button
          ref="viewSwitchButton"
          type="button"
          class="iconbutton view-switch"
          :disabled="switchingMapView"
          :aria-label="is3DViewActive ? 'Terug naar 2D' : 'Bekijk kaart in 3D'"
          @click="toggle3DView()"
        >
          {{ is3DViewActive ? "2D" : "3D" }}
        </button>
      </div>
      <ZoomPanel v-if="features.zoom" @zoom="zoomMap" />
    </div>
  </div>
</template>

<script>
import AlertMessage from "@/components/AlertMessage.vue";
import BaseLayersPanel from "@/components/BaseLayersPanel.vue";
import DrawingModal from "@/components/DrawingModal.vue";
import EmbedModal from "@/components/EmbedModal.vue";
import MorePanel from "@/components/MorePanel.vue";
import PrintModal from "@/components/PrintModal.vue";
import { useGlobalStore } from "@/stores";
import { useMapStore } from "@/stores/map_store";
import { renderTemplate } from "@/utils/template-renderer";
import GeoJSON from "ol/format/GeoJSON";
import { transform } from "ol/proj";
import { mapStores } from "pinia";
import { useConfirm } from "openvue";
import PrimeButton from "openvue/button";
import FilterListIcon from "../../assets/icons/filter-list-icon.svg";
import ListIcon from "../../assets/icons/list-icon.svg";
import MapIcon from "../../assets/icons/map-icon.svg";
import ObliqueIcon from "../../assets/icons/oblique-icon.svg";
import PanoramaIcon from "../../assets/icons/panorama-icon.svg";
import CompareLayersIcon from "../../assets/icons/compare-layers-icon.svg";
import { canEnableLayer, getFetchParameters } from "../../utils/auth";
import AboutPanel from "../AboutPanel";
import DataPanel from "../DataPanel";
import DataPanelButton from "../DataPanelButton.vue";
import DetailPanel from "../DetailPanel";
import FilterPanel from "../FilterPanel";
import GeoLocationButton from "../GeoLocationButton";
import LayersPanel from "../LayersPanel";
import ListPanel from "../ListPanel";
import PanoramaPanel from "../PanoramaPanel.vue";
import PointInfoPanel from "../PointInfoPanel";
import PrimaryButton from "../PrimaryButton";
import SearchPanel from "../SearchPanel";
import Measure3DPanel from "../tools/Measure3DPanel.vue";
import Navigation3DHelp from "../tools/Navigation3DHelp.vue";
import ToolsPanel from "../tools/ToolsPanel.vue";
import SunAndShadowPanel from "../tools/SunAndShadowPanel.vue";
import ZoomPanel from "../ZoomPanel";
import OpenLayersRenderer from "./renderers/OpenLayers/OpenLayers";
import CompareLayersPanel from "@/components/compare-layers/CompareLayersPanel.vue";
import CompareLayersSlider from "@/components/compare-layers/CompareLayersSlider.vue";
import TimeSliderPanel from "@/components/time-slider/TimeSliderPanel.vue";
import TimeSliderSlider from "@/components/time-slider/TimeSliderSlider.vue";
import { DEFAULT_DRAWING_COLOR, DEFAULT_DRAWING_FONT_SIZE, DEFAULT_DRAWING_STROKE_WIDTH } from "@/constants/defaults";
import { useEditLayerStore } from "@/stores/edit_layer_store";
import AddFeaturePanel from "@/components/edit-layers/AddFeaturePanel.vue";
import EditFeaturePanel from "@/components/edit-layers/EditFeaturePanel.vue";
import { getGeometryCenterCoordinates } from "@/utils/geometry-helpers";
import { pushHistoryState } from "@/utils/map-url-utils";
import { ELayerTypes } from "@/types/layer";
import { finalizeMultipartFeatureOnEnter, handleEditLayerToolUsed } from "@/components/MapRenderer/utils/edit-layer";
import { getWmsFeatureInfoUrl } from "@/services/wms";

const reverseGeocodingEndpoint = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/reverse";
const MAP_PADDING_RIGHT_INDEX = 3;
const STACKED_PANEL_BREAKPOINT = 1024;

export default {
  name: "MapRenderer",
  components: {
    PrimeButton,
    Measure3DPanel,
    Navigation3DHelp,
    TimeSliderSlider,
    TimeSliderPanel,
    CompareLayersSlider,
    CompareLayersPanel,
    EditFeaturePanel,
    AddFeaturePanel,
    PanoramaPanel,
    EmbedModal,
    AlertMessage,
    DrawingModal,
    PrintModal,
    MorePanel,
    BaseLayersPanel,
    FilterListIcon,
    ListIcon,
    PrimaryButton,
    SearchPanel,
    LayersPanel,
    DataPanel,
    PointInfoPanel,
    AboutPanel,
    DetailPanel,
    ListPanel,
    FilterPanel,
    OpenLayersRenderer,
    ToolsPanel,
    SunAndShadowPanel,
    ZoomPanel,
    GeoLocationButton,
    DataPanelButton,
    MapIcon,
    CompareLayersIcon,
    PanoramaIcon,
    ObliqueIcon,
  },
  props: {
    mapId: String,
    about: {
      type: String,
      required: false,
      default: "",
    },
    aboutTitle: {
      type: String,
      required: false,
      default: "",
    },
    thumbnail: {
      type: String,
      required: false,
      default: "",
    },
    initialLayers: Array,
    layerTree: {
      type: Array,
      default: () => [],
    },
    initialPosition: Object,
    user: Object,
    features: {
      type: Object,
      default: () => {
        return {
          scale: true,
        };
      },
    },
    settings: {
      type: Object,
      default: () => {
        return {
          facets: [],
        };
      },
    },
    isEmbed: {
      type: Boolean,
      default: () => false,
    },
    config: {
      type: Object,
      default: () => {
        return {
          viewers: [],
          features: {},
        };
      },
    },
    alert: String,
    adminMap: {
      type: Boolean,
      default: () => {
        return false;
      },
    },
    hideResetButton: {
      type: Boolean,
      default: () => {
        return false;
      },
    },
  },
  data() {
    return {
      position: this.initialPosition,
      is3DViewActive: false,
      switchingMapView: false,
      selectedTilesetFeature: null,
      measurement3D: null,
      drawFeatures: [],
      removedDrawFeatures: [],
      highlightedFeatures: [],
      selectedFeatures: [],
      tool: "",
      selectedArea: null,
      showDataPanel: false,
      showDataPanelFullScreen: false,
      showBaseLayersPanel: false,
      showNavigation3DHelp: false,
      showPanoramaPanel: false,
      showAbout: false,
      showList: false,
      showFilters: false,
      infoPanelExpanded: true,
      mapStore: null,
      mapPadding: [0, 0, 0, 0],
      computedStyle: {},
      modal: "",
      interaction: "",
      undoRedoInteraction: null,
      color: DEFAULT_DRAWING_COLOR,
      strokeWidth: DEFAULT_DRAWING_STROKE_WIDTH,
      fontSize: DEFAULT_DRAWING_FONT_SIZE,
      showPanoramaPanelFullScreen: false,
      loadingPrint: false,
      showCompareLayerPanel: false,
      compareLayers: false,
      selectGeometry: false,
      filterCheckedCount: 0,
      baseLayerChanged: false,
      initialBaseLayerId: null,
      initialDrawing: null,
      confirm: useConfirm(),
      newDrawing:
        JSON.stringify(this.initialDrawing) !== JSON.stringify(this.drawFeatures) ||
        (!this.initialDrawing && this.drawFeatures?.length > 0),
      showNotAllowedToEditLayerModal: false,
      editLayerName: null,
    };
  },
  computed: {
    ...mapStores(useGlobalStore, useEditLayerStore, useMapStore),
    /** The standard viewer can switch between 2D and 3D. */
    canUse3DView() {
      return !this.isEmbed && !this.adminMap;
    },
    layers() {
      return this.mapStore ? this.mapStore.layers : [];
    },
    /** Returns the visible 3D Tiles layers this user can open. */
    visible3DLayers() {
      return this.layers.filter(
        (layer) =>
          layer.source_type === ELayerTypes.TILES_3D &&
          !layer.is_base &&
          layer.is_visible &&
          layer.url &&
          canEnableLayer(layer, this.user),
      );
    },
    /** Returns the layers that have a data table in the current view. */
    dataLayers() {
      return this.mapStore?.visibleLayersForDataPanel ?? [];
    },
    measuredAreas() {
      return this.mapStore.measuredAreas;
    },
    showInfoPanel() {
      return (
        !this.showDataPanel &&
        !this.showPanoramaPanel &&
        !this.editLayerStore.hideOtherPanels &&
        Boolean(
          this.position.marker || this.selectedTilesetFeature || (this.is3DViewActive && this.selectedFeatures.length),
        )
      );
    },
    canSelectFeature() {
      return this.features.datapanel === true && !this.isEmbed && !this.showPanoramaPanel;
    },
    panoramaViewers() {
      return this.config.viewers.filter((v) => !v.is_oblique);
    },
    obliqueViewers() {
      return this.config.viewers.filter((v) => v.is_oblique);
    },
    obliqueViewerUrl() {
      if (this.obliqueViewers.length === 0) {
        return "";
      }

      if (!this.obliqueViewers[0].url) {
        return "";
      }

      const position = this.position.marker || this.position.center;

      const latlong = transform(position, "EPSG:28992", "EPSG:4326");

      const properties = {
        lat: latlong[1],
        lon: latlong[0],
        x: position[0],
        y: position[1],
      };

      return renderTemplate(this.obliqueViewers[0].url, properties);
    },
    mapArea() {
      if (!this.config.map_area) {
        return;
      }

      const geojsonFormat = new GeoJSON();
      return geojsonFormat.readFeatures(this.config.map_area);
    },
    selectedAreaDataPanel() {
      if (this.tool === "SELECT_AREA" || this.tool === "SELECT_CIRCLE" || this.selectGeometry) {
        return this.selectedArea;
      }

      return null;
    },
    regularLayers() {
      return this.mapStore ? this.mapStore.regularLayers : [];
    },
    wmsWfsAndWMTSLayers() {
      return this.mapStore ? this.mapStore.wmsWfsAndWMTSLayers : [];
    },
    countOfLayersWithActiveFilters() {
      return this.mapStore ? this.mapStore.getActiveLayersWithFilterCount : 0;
    },
    countOfActiveSelectedFiltersForLayer() {
      return this.mapStore && this.settings.facets
        ? this.mapStore.getActiveSelectedItemCountPerFilterForLayer(this.settings.filterLayerId, this.settings.facets)
        : 0;
    },
    drawingId() {
      return this.mapStore ? this.mapStore.drawingId : null;
    },
  },
  watch: {
    showInfoPanel(visible) {
      if (!visible) this.infoPanelExpanded = true;
      this.fitSidePanels();
    },
    showDataPanel() {
      this.fitSidePanels();
    },
    initialPosition: {
      handler(value) {
        this.position = value;
      },
      deep: true,
    },
    "mapStore.layers": {
      handler(value) {
        if (!this.adminMap) {
          pushHistoryState(
            this.position,
            this.mapStore.selectedBaseLayer,
            this.mapStore.visibleLayers,
            this.drawingId,
            this.isEmbed,
          );
        }

        // Notify parent window if in embed mode
        if (this.isEmbed && window.parent !== window) {
          this.notifyIframeParentOfStateChange();
        }

        const editableLayers = value.filter(
          (layer) =>
            layer.is_visible && layer.can_write && (layer.source_type === "WMS_WFS" || layer.source_type === "WFS"),
        );

        this.editLayerStore.setEditableLayers(editableLayers);
      },
      deep: true,
    },
    "mapStore.layerFilters": {
      handler() {
        if (!this.position.marker) {
          return;
        }

        this.getFeatureInfo(this.position);
      },
      deep: true,
    },
    // Don't highlight features on the map after editing
    "editLayerStore.modifiedFeature": {
      handler(value) {
        if (value) {
          this.highlightedFeatures = [];
        }
      },
      deep: true,
    },
    initialLayers: {
      handler(value) {
        const layersCopy = value.map((layer) => ({ ...layer }));

        this.mapStore.setLayers(layersCopy);
        this.mapStore.setBaseLayer(layersCopy.find((l) => l.is_base && l.is_visible));
        this.mapStore.activateVisibleTimeSliderLayer();
      },
      deep: true,
    },
    features: {
      handler(value) {
        this.showAbout = value.showAbout ? value.showAbout : false;
        if (!value.measure && this.measurement3D) {
          this.set3DMeasurementEnabled(false);
        }
      },
      deep: true,
    },
  },
  created() {
    this.mapStore = useMapStore(this.mapId);

    const layersCopy = this.initialLayers.map((layer) => ({ ...layer }));

    // Store initial base layer ID
    const initialBaseLayer = layersCopy.find((l) => l.is_base && l.is_visible);
    if (initialBaseLayer) {
      this.initialBaseLayerId = initialBaseLayer.id;
    }

    this.mapStore.setLayers(layersCopy);
    this.mapStore.setBaseLayer(initialBaseLayer);
    this.mapStore.activateVisibleTimeSliderLayer();

    if (this.globalStore.drawing) {
      this.mapStore.setDrawingId(this.globalStore.drawing);
      this.fetchDrawing();
    }
  },
  mounted() {
    // Watch after setup so the layers saved with the map do not open 3D on page load.
    this.$watch("visible3DLayers", (layers, previousLayers) => {
      const selectedLayer = this.selectedTilesetFeature?.layer;
      if (selectedLayer && !layers.some((layer) => layer.id === selectedLayer.id)) {
        this.clear3DTilesSelection();
      }

      const shouldEnter3D =
        !this.is3DViewActive &&
        this.canUse3DView &&
        layers.some((layer) => !previousLayers.some((previousLayer) => previousLayer.id === layer.id));
      if (shouldEnter3D) {
        void this.toggle3DView({ focusButton: false });
      }
    });
    window.addEventListener("resize", this.onResizeWindow);
    document.addEventListener("keydown", this.finalizeMultipartFeatureOnEnter);
    this.$nextTick(() => {
      this.setWindowInnerWidth();
      this.setViewportHeight();
    });
    this.showAbout = this.features.showAbout ? this.features.showAbout : false;
  },
  unmounted() {
    window.removeEventListener("resize", this.onResizeWindow);
    document.removeEventListener("keydown", this.finalizeMultipartFeatureOnEnter);
  },
  methods: {
    navigateToPosition(position) {
      this.clear3DTilesSelection();
      if (this.is3DViewActive) {
        this.setSelectedFeatures([]);
      }
      this.setPosition({ ...position, source: "navigation" });
    },
    zoomMap(levels) {
      const view = this.$refs.map?.getView();
      const zoom = (view?.getZoom() ?? this.position.zoom) + levels;
      this.setPosition({ ...this.position, zoom, source: "zoom" }, true);
    },
    handle3DPick(pick) {
      const { feature, wfsFeature, location } = pick;
      if ((feature || wfsFeature) && this.showDataPanel) {
        this.toggleDataPanel();
      }
      this.selectedTilesetFeature = feature;
      this.setSelectedFeatures(wfsFeature ? [wfsFeature] : []);
      const view = this.$refs.map?.getView();
      this.setPosition(
        {
          ...this.position,
          center: view?.getCenter() ?? this.position.center,
          zoom: view?.getZoom() ?? this.position.zoom,
          marker: location?.coordinate ?? null,
          source: "map",
        },
        false,
        false,
      );
    },
    /** Removes the selected 3D object and its highlight. */
    clear3DTilesSelection() {
      this.selectedTilesetFeature = null;
      this.$refs.map?.clear3DSelection?.();
    },
    show3DMessage(message) {
      this.$toast?.add({ severity: "warn", summary: "3D-kaart", detail: message, life: 5000 });
    },
    set3DSunAndShadows(enabled, date) {
      this.$refs.map?.set3DSunAndShadows(enabled, date);
    },
    reset3DNorth() {
      this.$refs.map?.reset3DNorth();
    },
    set3DMeasurementEnabled(enabled) {
      this.$refs.map?.set3DMeasurementEnabled(enabled);
    },
    async toggle3DView(options = {}) {
      const { focusButton = true } = options;
      if (this.switchingMapView || (!this.is3DViewActive && !this.canUse3DView)) {
        return;
      }
      const enable3D = !this.is3DViewActive;
      this.switchingMapView = true;
      try {
        if (enable3D && this.showPanoramaPanel) {
          this.togglePanoramaPanel();
          await this.$nextTick();
        }
        const map = this.$refs.map;
        this.is3DViewActive = Boolean(await map?.set3DEnabled(enable3D));
        if (this.is3DViewActive && !this.canUse3DView) {
          await map.set3DEnabled(false);
          this.is3DViewActive = false;
        }
        if (this.is3DViewActive || !enable3D) {
          this.setSelectedFeatures([]);
        }
        if (!this.is3DViewActive) {
          this.showNavigation3DHelp = false;
          this.clear3DTilesSelection();
        }
      } finally {
        this.switchingMapView = false;
        this.$nextTick(() => {
          this.setViewportHeight();
          if (focusButton) {
            this.$refs.viewSwitchButton?.focus();
          }
        });
      }
    },
    finalizeMultipartFeatureOnEnter(event) {
      if (this.is3DViewActive || event.key !== "Enter") {
        return;
      }

      const finalizedDrawing = finalizeMultipartFeatureOnEnter({
        editLayerStore: this.editLayerStore,
        tool: this.tool,
        clearTool: () => this.setTool(""),
      });

      if (finalizedDrawing) {
        event.preventDefault();
      }
    },
    notifyIframeParentOfStateChange() {
      // Notifies the parent window of active layer, zoom, and position changes
      // while configuring the embed, so it can update the embed URL accordingly.
      if (!window.parent || window.parent === window) {
        return;
      }

      const serializablePosition = {
        center: this.position.center ? [this.position.center[0], this.position.center[1]] : null,
        zoom: this.position.zoom,
      };

      const serializableLayers = this.mapStore.layers.map((layer) => ({
        id: layer.id,
        is_visible: layer.is_visible,
        is_base: layer.is_base,
        name: layer.name,
      }));

      window.parent.postMessage(
        {
          type: "map-state-update",
          position: serializablePosition,
          layers: serializableLayers,
        },
        window.location.origin,
      );
    },
    onResizeWindow() {
      this.fitSidePanels();
      this.setViewportHeight();
    },
    onSplitterResizeEnd() {
      this.$nextTick(() => {
        this.setViewportHeight();
      });
    },
    setViewportHeight() {
      const fallbackContainerHeight = this.$refs.mapContainer?.clientHeight ?? window.innerHeight;
      const mapViewportHeight = this.$refs.map?.$el?.clientHeight;
      const resolvedHeight = Number.isFinite(mapViewportHeight) ? mapViewportHeight : fallbackContainerHeight;
      this.computedStyle["--vh"] = `${resolvedHeight / 100}px`;
    },
    async setPosition(position, animateFast = false, animate = true) {
      this.position = {
        ...position,
        animateFast: animateFast,
        animate: animate,
      };

      if (!this.adminMap) {
        pushHistoryState(
          this.position,
          this.mapStore.selectedBaseLayer,
          this.mapStore.visibleLayers,
          this.drawingId,
          this.isEmbed,
        );
      }

      // Notify parent window if in embed mode
      if (this.isEmbed && window.parent !== window) {
        this.notifyIframeParentOfStateChange();
      }

      if (!position.marker) {
        this.highlightedFeatures = [];
        return;
      }

      // Skip `getFeatureInfo` when the position change came from the map itself (`ol-view`)
      // or from `showFeatureOnMap` (`show-feature`). Those flows update the view or display
      // an already known feature, so they should not trigger a new feature-info lookup.
      if (position.source !== "ol-view" && position.source !== "zoom") {
        this.reverseGeocode(position);
        if (position.source !== "show-feature") {
          this.getFeatureInfo(position);
        }
      }
    },
    async reverseGeocode(position) {
      try {
        const result = await fetch(
          `${reverseGeocodingEndpoint}?X=${position.marker[0]}&Y=${position.marker[1]}&rows=1&distance=20`,
        );
        if (!result.ok) {
          throw new Error(`Could not look up the address (${result.status})`);
        }
        const data = await result.json();
        if (!this.position.marker?.every((coordinate, index) => coordinate === position.marker[index])) {
          return;
        }

        const coordinates = `${Math.round(position.marker[0] * 100) / 100}, ${
          Math.round(position.marker[1] * 100) / 100
        }`;

        const convertedPosition = transform([position.marker[0], position.marker[1]], "EPSG:28992", "EPSG:4326");
        const coordEPSG4326 = `${Math.round(convertedPosition[1] * 1000) / 1000}, ${
          Math.round(convertedPosition[0] * 1000) / 1000
        }`;

        if (!data.response.docs || data.response.docs.length === 0) {
          this.globalStore.setSearchQuery({ coordinates: coordinates, coordEPSG4326: coordEPSG4326 });
          return;
        }

        const object = data.response.docs[0];
        this.globalStore.setSearchQuery({
          title: object.weergavenaam,
          coordinates: coordinates,
          coordEPSG4326: coordEPSG4326,
        });
      } catch (e) {
        console.error(e);
      }
    },
    async getFeatureInfo(position) {
      this.highlightedFeatures = [];
      if (this.selectedTilesetFeature) {
        return;
      }

      this.mapStore.visibleLayersForFeatures
        .filter((layer) => layer.source_type === ELayerTypes.WMS || layer.source_type === ELayerTypes.WMS_WFS)
        .map(async (layer) => {
          try {
            const url = getWmsFeatureInfoUrl(
              layer,
              this.mapStore,
              { center: this.position.center, zoom: this.position.zoom, marker: position.marker },
              { infoFormat: "application/json", featureCount: 20 },
            );
            if (!url) {
              return;
            }
            const result = await fetch(url, getFetchParameters(layer, this.user));
            if (!result.ok) {
              throw new Error(`Could not load feature information (${result.status})`);
            }
            const data = await result.json();
            if (
              this.selectedTilesetFeature ||
              !this.position.marker?.every((coordinate, index) => coordinate === position.marker[index])
            ) {
              return;
            }
            const features = data.features.map((feature) => new GeoJSON().readFeature(feature));

            if (!layer.disable_highlighted_style) {
              this.highlightedFeatures = [...this.highlightedFeatures, ...features];
            }
          } catch (e) {
            console.error(e);
          }
        });
    },
    printMapToPdf(settings) {
      this.$refs.map.printToPdf(settings);
    },
    async fetchDrawing() {
      const response = await fetch(`/atlas/api/v1/drawings/${this.drawingId}/`);
      if (!response.ok) {
        return false;
      }

      const data = await response.json();

      const geojsonFormat = new GeoJSON();
      this.drawFeatures = data.features.map((feature) => geojsonFormat.readFeature(feature));
    },
    drawingSaved(id) {
      if (!this.adminMap) {
        pushHistoryState(this.position, this.mapStore.selectedBaseLayer, this.mapStore.visibleLayers, id, this.isEmbed);
      }

      this.mapStore.setDrawingId(id);
      this.modal = "drawing";
    },
    clearDrawing() {
      this.drawFeatures = [];
      this.mapStore.setDrawingId(null);
      if (!this.adminMap) {
        pushHistoryState(
          this.position,
          this.mapStore.selectedBaseLayer,
          this.mapStore.visibleLayers,
          null,
          this.isEmbed,
        );
      }
    },
    toggleModal(modal) {
      this.modal = modal;
    },
    toggleShowNotAllowedtoEditLayerModal() {
      this.showNotAllowedToEditLayerModal = false;
      this.editLayerName = null;
    },
    togglePanoramaPanel() {
      this.showBaseLayersPanel = false;
      this.showPanoramaPanel = !this.showPanoramaPanel;

      if (!this.showPanoramaPanel) {
        this.showPanoramaPanelFullScreen = false;
      }

      this.$nextTick(() => {
        this.setViewportHeight();
      });
    },
    togglePanoramaPanelFullScreen(fullscreen) {
      this.showPanoramaPanelFullScreen = fullscreen;

      this.$nextTick(() => {
        this.setViewportHeight();
      });
    },
    toggleDataPanel() {
      this.showDataPanel = !this.showDataPanel;
      if (!this.showDataPanel) {
        // Reset selected area and make sure tool is no longer set to measure.
        this.selectedArea = null;
        this.selectGeometry = false;
        this.setTool("");
      }
    },
    toggleDataPanelFullScreen() {
      this.showDataPanelFullScreen = !this.showDataPanelFullScreen;
      this.fitSidePanels();
    },
    toggleInfoPanel(expandInfoPanel) {
      this.infoPanelExpanded = expandInfoPanel;
      this.fitSidePanels();
    },
    closeAbout() {
      this.showAbout = false;
      this.setWindowInnerWidth();
    },
    /**
     * Keep one panel on small screens and reserve one panel width for the map on desktop.
     * @param {"list" | "filters"} [openingPanel] - Panel to keep when switching between panels.
     */
    fitSidePanels(openingPanel) {
      const stacked = window.innerWidth <= STACKED_PANEL_BREAKPOINT;
      const container = this.$refs.mapContainer;
      const panelWidth = parseFloat(getComputedStyle(container).getPropertyValue("--width-detail"));
      const remainingWidth = container.clientWidth - this.getSidePanelWidth();

      if (stacked || remainingWidth < 2 * panelWidth) {
        if (openingPanel) {
          // Switching panels should keep the selected area available to the list.
          this.showDataPanel = false;
          if (this.showInfoPanel) this.navigateToPosition({ ...this.position, marker: null });
        } else if (this.showDataPanel || this.showInfoPanel) {
          this.showList = false;
          this.showFilters = false;
        }
      }

      if (this.showList && this.showFilters && (stacked || remainingWidth < 3 * panelWidth)) {
        if (openingPanel === "filters") this.showList = false;
        else this.showFilters = false;
      }
      this.$nextTick(() => this.setWindowInnerWidth());
    },
    /** Return the width reserved by the data or information panel. */
    getSidePanelWidth() {
      const container = this.$refs.mapContainer;
      if (this.showDataPanel) return this.showDataPanelFullScreen ? container.clientWidth : container.clientWidth / 2;
      if (!this.showInfoPanel) return 0;
      if (this.infoPanelExpanded) return container.clientWidth / 2;
      return parseFloat(getComputedStyle(container).getPropertyValue("--width-detail"));
    },
    /** Keep the map centered in the space left by the visible panels. */
    setWindowInnerWidth() {
      const listWidth = this.$refs.listPanel?.$el.offsetWidth ?? 0;
      const filterWidth = this.$refs.filterPanel?.$el.offsetWidth ?? 0;
      this.mapPadding[MAP_PADDING_RIGHT_INDEX] =
        window.innerWidth <= STACKED_PANEL_BREAKPOINT || (this.showDataPanel && this.showDataPanelFullScreen)
          ? 0
          : this.getSidePanelWidth() + listWidth + filterWidth;
    },
    /** Restore focus to the list trigger only when the user explicitly closes the panel. */
    toggleList() {
      this.showList = !this.showList;
      this.fitSidePanels(this.showList ? "list" : undefined);
      if (!this.showList) {
        this.$nextTick(() => this.$refs.openList?.$el.focus());
      }
    },
    /** Restore focus to the filter trigger only when the user explicitly closes the panel. */
    toggleFilters() {
      this.showFilters = !this.showFilters;
      this.fitSidePanels(this.showFilters ? "filters" : undefined);
      if (!this.showFilters) {
        this.$nextTick(() => this.$refs.openFilters?.$el.focus());
      }
    },
    toggleAbout() {
      this.showAbout = !this.showAbout;
    },
    setTool(tool) {
      this.tool = tool;
    },
    toolUsed(result) {
      if (result && result.sketch && (result.tool === "SELECT_AREA" || result.tool === "SELECT_CIRCLE")) {
        this.selectedArea = result.sketch.getGeometry();
      }

      switch (result.tool) {
        case "MEASURE_AREA":
        case "MEASURE_LINE":
          this.mapStore.addMeasuredArea(result.sketch.getGeometry());
          break;
        case "SELECT_AREA":
        case "SELECT_CIRCLE":
          this.showDataPanel = true;
          this.selectedArea = result.sketch.getGeometry();
          this.globalStore.setSelectedArea(result.sketch.getGeometry());
          break;
        case "DRAW_POINT":
        case "DRAW_LINE":
        case "DRAW_POLYGON":
        case "DRAW_COORDINATE":
        case "DRAW_LABEL":
          this.drawFeatures.push(result.sketch);
          this.removedDrawFeatures = [];
          break;
        case "Point":
        case "Polygon":
        case "LineString":
        case "LinearRing":
        case "Circle":
        case "MultiPoint":
        case "MultiLineString":
        case "MultiPolygon":
          handleEditLayerToolUsed({
            editLayerStore: this.editLayerStore,
            result,
            clearTool: () => this.setTool(""),
          });
          break;
      }
    },
    setInteraction(interaction) {
      if (interaction === "UNDO" && this.drawFeatures.length) {
        this.removedDrawFeatures.push(this.drawFeatures.pop());
      }

      if (interaction === "REDO" && this.removedDrawFeatures.length) {
        this.drawFeatures.push(this.removedDrawFeatures.pop());
      }
    },
    setSelectedFeatures(selectedFeatures) {
      this.selectedFeatures = selectedFeatures;
    },
    setSelectedArea(selectedArea) {
      this.selectedArea = selectedArea;
    },
    getSelectedLayer(layerId) {
      if (layerId) {
        return this.layers.find((filter) => {
          return filter.id === layerId;
        });
      }

      return null;
    },
    toggleBaseLayersPanel() {
      this.showPanoramaPanel = false;
      this.showNavigation3DHelp = false;
      this.showBaseLayersPanel = !this.showBaseLayersPanel;
    },
    setNavigation3DHelp(open) {
      this.showNavigation3DHelp = open;
      if (open) {
        this.showBaseLayersPanel = false;
      }
    },
    /** Fit the map to a geometry or extent without exceeding the requested zoom level. */
    onFit(position, maxZoom = 19) {
      this.$refs.map.fit(position, { maxZoom, duration: 1000 });
    },
    /** Reveal the selected layer without losing its filters or zooming beyond its visible range. */
    async showFeatureFromList(feature, layer) {
      if (!layer.is_visible && canEnableLayer(layer, this.user)) {
        this.mapStore.toggleLayer({ selectedLayerId: layer.id, is_visible: true }, { preserveFilters: true });
      }
      this.showDataPanel = false;
      this.toggleInfoPanel(false);
      await this.showFeatureOnMap(feature, layer, Math.min(19, layer.zoom_max ?? 19));
      if (!this.showList) this.$refs.pointInfoPanel?.focusCloseButton();
    },
    /** Highlight a feature and open its details at the center of its geometry. */
    async showFeatureOnMap(feature, layer, maxZoom = 19) {
      this.clear3DTilesSelection();
      const readOptions = {
        dataProjection: feature.crs ? undefined : "EPSG:28992",
        featureProjection: "EPSG:28992",
      };
      const geoFeature = new GeoJSON().readFeature(feature, readOptions);
      const geometry = geoFeature.getGeometry();
      const center = getGeometryCenterCoordinates(geometry);

      await this.setPosition(
        {
          ...this.position,
          marker: center,
          source: "show-feature",
        },
        false,
        false,
      );

      if (layer.source_type === ELayerTypes.WFS) {
        geoFeature.set("layer_id", layer.id, true);
        this.setSelectedFeatures([geoFeature]);
      }

      this.highlightedFeatures = layer?.disable_highlighted_style ? [] : [geoFeature];
      this.onFit(geometry, maxZoom);
    },
    setColor(color) {
      this.color = color;
    },
    setStrokeWidth(strokeWidth) {
      this.strokeWidth = strokeWidth;
    },
    setFontSize(fontSize) {
      this.fontSize = fontSize;
    },
    setLoadingPrint(loading) {
      this.loadingPrint = loading;
    },
    resetMap() {
      this.mapStore.resetAllFilters();

      // Check for /atlas/maps/ID pattern
      const mapsMatch = window.location.pathname.match(/\/atlas\/maps\/([^/]+)/);
      // Check for /atlas/@ pattern (direct coordinates)
      const coordsMatch = window.location.pathname.match(/\/atlas\/@([^/]+)/);
      // Check for drawing= in url
      const drawingMatch = window.location.pathname.match(/\/drawing=([^/]+)(?:\/|$)/);

      if (mapsMatch) {
        // Navigate to the new URL with just the position
        window.location.href = `${window.location.origin}/atlas/maps/${mapsMatch[1]}/${drawingMatch ? `drawing=${drawingMatch[1]}` : ""}`;
      } else if (coordsMatch) {
        // Navigate to the new URL with just the coordinates
        window.location.href = `${window.location.origin}/atlas/@${coordsMatch[1]}/${drawingMatch ? `drawing=${drawingMatch[1]}` : ""}`;
      } else {
        window.location.href = `${window.location.origin}/atlas/`;
      }
    },
    confirmResetMap(event) {
      if (!event) {
        return;
      }

      this.confirm.require({
        target: event.target,
        group: "templating",
        message: `Weet u zeker dat u alles wilt herstellen naar de standaard instellingen? Alle filters, lagen, getekende objecten, geselecteerde gebieden en instellingen worden verwijderd.`,
        rejectProps: {
          icon: "pi pi-times",
          label: "Annuleer",
          outlined: true,
        },
        acceptProps: {
          icon: "pi pi-refresh",
          label: "Herstel",
        },
        accept: () => {
          this.resetMap();
        },
        reject: () => {},
      });
    },
    toggleCompareLayerPanel() {
      if (!this.compareLayers) {
        this.compareLayers = true;
      }

      this.showCompareLayerPanel = !this.showCompareLayerPanel;
    },
    toggleTimeSliderPanel() {
      this.mapStore.toggleTimeSliderPanel();
    },
    closeCompareLayerPanel() {
      this.showCompareLayerPanel = false;
    },
    closeTimeSliderPanel() {
      this.mapStore.closeTimeSliderPanel();
    },
    disableTimeSlider() {
      this.mapStore.disableTimeSlider();
    },
    stopCompareLayers() {
      this.showCompareLayerPanel = false;
      this.compareLayers = false;
    },
    refreshLayer(id) {
      this.$refs.map.refreshLayer(id);
    },
    selectFeature(geometry) {
      if (!this.canSelectFeature) {
        return;
      }

      this.selectedArea = geometry;
      this.selectGeometry = true;
      this.showDataPanel = true;
      this.$refs.map.fit(geometry, { maxZoom: 19, duration: 1000 });
      this.tool = "SELECT_FEATURE";
    },
  },
};
</script>

<style>
@import "../../assets/styles/main.css";
</style>

<style scoped>
.map-frame,
.map-container {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
}

/* When portal header is active its height must be subtracted of total height. */
.map-frame.portalHeader {
  height: calc(100dvh - 55px);
}

.renderer-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: column;
  background: var(--color-white);
}

@media (max-width: 1024px) {
  .map-container {
    flex-direction: column;
  }

  .ui-container {
    order: -1;
  }
}

.ui-container {
  z-index: 1;
  flex-grow: 1;
  height: 100%;
  position: relative;
  pointer-events: none;
}

.ui-container > * {
  pointer-events: auto;
}

.bottom-left-panels {
  z-index: 1;
  position: absolute;
  bottom: var(--padding-screen);
  left: var(--padding-screen);
}

.bottom-center-panels {
  z-index: 1;
  position: absolute;
  bottom: var(--padding-screen);
  left: 0;
  right: 0;
  margin-inline: auto;
  width: fit-content;
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
}

.top-right-panels {
  position: absolute;
  top: calc((var(--padding-screen) * 2) + var(--width-button-large));
  right: var(--padding-screen);
  display: flex;
  gap: 12px;
}

.top-left-panels {
  position: absolute;
  left: var(--padding-screen);
  top: var(--padding-screen);
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ui-button-wrapper,
.bottom-right-buttons > :deep(.ui-button-wrapper) {
  display: flex;
  flex-direction: column;
  background: white;
  border-radius: var(--radius-normal);
  overflow: hidden;
  box-shadow: var(--shadow-normal);
}

@media (min-width: 1024px) {
  .top-left-panels.extra-padding {
    left: calc(var(--padding-screen) * 2);
    max-width: calc(100% - var(--padding-screen) * 3);
  }
}

@media (min-width: 576px) {
  .top-right-panels {
    top: var(--padding-screen);
  }
}

@media (max-width: 576px) {
  .top-left-panels {
    left: 0;
    top: 0;
    padding: var(--padding-screen);
    width: 100%;
  }
}

@media (max-width: 640px) {
  .bottom-center-panels {
    width: 100%;
    padding: 0 var(--padding-screen);
  }

  .bottom-panels-padding {
    padding-bottom: 60px;
  }
}

.bottom-right-panels {
  z-index: 1;
  position: absolute;
  bottom: var(--padding-screen);
  right: var(--padding-screen);
  display: flex;
  flex-direction: column;
}

@media (max-width: 1024px) {
  .bottom-right-panels.above-detail-panel {
    bottom: calc(40% + var(--padding-screen));
  }
}

.bottom-right-panels > *:not(:last-child) {
  margin-bottom: 12px;
}

.bottom-right-panels :deep(.bottom-right-popup) {
  position: absolute;
  bottom: 100%;
  right: 0;
  padding: 8px 12px;
  background: white;
  border-radius: var(--radius-small);
  border-bottom-right-radius: 0;
  box-shadow: var(--shadow-normal);
}

.view-switch {
  width: var(--width-button-normal);
  height: var(--width-button-normal);
  font-weight: 600;
}

.search-panel {
  z-index: 2;
}

.toggle-buttons {
  position: absolute;
  top: calc(8px + var(--width-button-large));
  left: 0;
  display: flex;
}

.toggle-buttons.position-top {
  top: 0;
}

@media (max-width: 576px) {
  .toggle-buttons {
    width: 60vw;
    flex-wrap: wrap;
    top: calc(var(--padding-screen) * 2 + var(--width-button-large));
    left: var(--padding-screen);
  }

  .toggle-buttons.position-top {
    top: var(--padding-screen);
  }
}

.toggle-buttons > *:not(:last-child) {
  margin-right: 8px;
  margin-bottom: 8px;
}

.datapanel-btn-wrapper {
  display: flex;
  background: white;
  width: var(--width-button-large);
  overflow: hidden;
  border-radius: var(--radius-normal);
  box-shadow: var(--shadow-normal);
  transition:
    width 0.1s ease,
    border-radius 0.1s;
  height: var(--width-button-large);
}

.bottom-right-buttons {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  background: white;
  border-radius: var(--radius-normal);
  box-shadow: var(--shadow-normal);
  transition:
    height 0.1s ease,
    border-radius 0.1s;
}

.bottom-right-buttons > :deep(.ui-button-wrapper > .iconbutton) {
  width: var(--width-button-normal);
  height: var(--width-button-normal);
}

.bottom-right-buttons .iconbutton:first-child & .iconbutton:not(:only-child) {
  box-sizing: content-box;
  border-bottom: 1px solid var(--color-grey-50);
}

.panorama-splitter {
  z-index: 2;
}
</style>
