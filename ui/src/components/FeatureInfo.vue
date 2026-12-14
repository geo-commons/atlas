<template>
  <ExpandButton v-if="displayedFeatures.length > 0 || html" :title="featureInfoTitle" :is-open="isOpen" class="feature">
    <div v-if="html" class="html" v-html="html" />
    <div v-for="feature in displayedFeatures" :key="feature.id" class="border-bottom">
      <div class="feature-select">
        <p v-if="tilesetProperties && filterProperties(feature.properties).length === 0" class="tw-px-5">
          Voor dit object zijn geen eigenschappen beschikbaar.
        </p>
        <table-list>
          <table>
            <tbody>
              <tr v-for="property in filterProperties(feature.properties)" :key="property">
                <td>{{ formatProperty(property) }}</td>
                <td>
                  <RichValue :data-key="property" :data-value="feature.properties[property]" />
                </td>
              </tr>
              <tr
                v-for="property in tilesetProperties ? [] : Object.keys(layer.templated_properties ?? {})"
                :key="property"
              >
                <td>
                  {{ formatProperty(property) }}
                </td>
                <td>
                  <MarkdownTemplate
                    :source="layer.templated_properties[property]"
                    :data="getTemplatedPropertiesData(feature.properties)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </table-list>
      </div>

      <div v-if="!tilesetProperties" class="tw-flex tw-px-5 tw-py-2 tw-gap-3 tw-flex-wrap">
        <Button
          v-if="!shouldHideSelectButton(feature)"
          v-tippy
          aria-label="Maak selectie"
          content="Maak selectie"
          outlined
          severity="secondary"
          class="!tw-text-sm !tw-font-medium"
          aria-haspopup="true"
          aria-controls="overlay_menu"
          @click="selectFeature(feature)"
        >
          Maak selectie
          <AreaSelectIcon class="icon __smedium" />
        </Button>
        <Button
          v-if="showEditLayerButton(layer)"
          outlined
          severity="secondary"
          class="!tw-text-sm !tw-font-medium"
          aria-haspopup="true"
          aria-controls="overlay_menu"
          @click="toggleEditLayerMode(feature)"
        >
          Bewerk
          <EditIcon />
        </Button>
        <Button
          v-if="feature.geometry"
          v-tippy
          aria-label="Bekijk object"
          content="Bekijk object"
          outlined
          severity="secondary"
          class="!tw-text-sm !tw-font-medium"
          aria-haspopup="true"
          aria-controls="overlay_menu"
          @click="() => $emit('show-feature-on-map', feature, layer)"
        >
          Bekijk
          <MarkerIcon class="icon __marker __smedium" />
        </Button>
        <Button
          v-tippy
          aria-label="Kopieer object"
          content="Kopieer object"
          outlined
          severity="secondary"
          class="!tw-text-sm !tw-font-medium"
          aria-haspopup="true"
          aria-controls="overlay_menu"
          @click="copyFeature(feature)"
        >
          {{ checkCopyStatus(feature.id) ? "Gekopieerd!" : "Kopieer" }}
          <CopyIcon class="icon __smedium" />
        </Button>
      </div>

      <div v-for="(linkedData, key) in tilesetProperties ? [] : layer.linked_data" :key="key">
        <div v-if="feature.properties[linkedData.source_key] && showTemplatesAndLinkedData" class="linked-data">
          <LinkedDataTable
            :linked-data="linkedData"
            :overall-filter="{ key: linkedData.target_key, value: feature.properties[linkedData.source_key] }"
            :position="position"
            @set-position="setPosition"
            @on-fit="(value) => onFit(value)"
          />
        </div>
      </div>

      <div v-for="(template, key) in tilesetProperties ? [] : layer.templates" :key="key">
        <FeatureInfoTemplate
          v-if="showTemplatesAndLinkedData"
          :layer="layer"
          :template="template"
          :feature="feature"
          class="template"
        />
      </div>

      <Accordion
        v-if="!tilesetProperties && showNewTables && layer.related_tables?.length"
        :value="[0]"
        multiple
        class="tw-ml-2"
      >
        <RelatedTableAccordionPanel
          v-for="(relatedTable, key) in layer.related_tables"
          :key="key"
          v-slot="{ setCount }"
          :value="key"
          :title="relatedTable.related_table_title ? relatedTable.related_table_title : relatedTable.title"
        >
          <RelatedTableList
            :layer-feature="feature"
            :position="position"
            :related-table="relatedTable"
            :related-table-title="
              relatedTable.related_table_title ? relatedTable.related_table_title : relatedTable.title
            "
            :field-mapping="relatedTable.field_mapping"
            @update-count="setCount"
            @select-related-table-object="onSelectRelatedTableObject"
          />
        </RelatedTableAccordionPanel>
      </Accordion>
    </div>
  </ExpandButton>
</template>

<script>
import LinkedDataTable from "./LinkedDataTable.vue";
import TableList from "./TableList";
import TileWMS from "ol/source/TileWMS";
import View from "ol/View";
import ExpandButton from "./ExpandButton";
import RichValue from "./RichValue";
import FeatureInfoTemplate from "./FeatureInfoTemplate";
import MarkdownTemplate from "./MarkdownTemplate";
import { mapState, mapStores } from "pinia";
import { useGlobalStore } from "@/stores";
import { formatRawString } from "@/utils/string-helpers";
import MarkerIcon from "@/assets/icons/marker-icon.svg";
import CopyIcon from "@/assets/icons/copy-icon.svg";
import AreaSelectIcon from "@/assets/icons/area-select-icon.svg";
import EditIcon from "@/assets/icons/edit-icon.svg";
import { useEditLayerStore } from "@/stores/edit_layer_store";
import { EditLayerMode } from "@/types/map";
import GeoJSON from "ol/format/GeoJSON";
import { ELayerTypes } from "@/types/layer";
import { optionsFromCapabilities } from "ol/source/WMTS";
import WMTSCapabilities from "ol/format/WMTSCapabilities";
import RelatedTableAccordionPanel from "@/components/related-tables/RelatedTableAccordionPanel.vue";
import RelatedTableList from "@/components/related-tables/RelatedTableList.vue";
import { useMapStore } from "@/stores/map_store";
import { getWmsTimeParameter } from "@/utils/wms-time";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { getWmtsFeatureInfoUrl } from "@/utils/imagery-feature-info";

export default {
  name: "FeatureInfo",
  components: {
    RelatedTableAccordionPanel,
    RelatedTableList,
    EditIcon,
    MarkerIcon,
    CopyIcon,
    AreaSelectIcon,
    TableList,
    LinkedDataTable,
    ExpandButton,
    RichValue,
    FeatureInfoTemplate,
    MarkdownTemplate,
  },
  props: {
    layer: Object,
    tilesetProperties: Object,
    mapId: String,
    position: Object,
    config: Object,
    atlasFeatures: Object,
    isOpen: Boolean,
    selectedFeatures: {
      type: Array,
      default: () => [],
    },
  },
  emits: [
    "set-position",
    "on-fit",
    "select-feature-details",
    "show-feature-on-map",
    "select-feature",
    "select-related-linked-data",
    "select-related-table-object",
  ],
  data() {
    return {
      features: [],
      html: "",
      mapStore: useMapStore(this.mapId),
      featureInfoRequest: null,
      onCopy: {},
    };
  },
  computed: {
    ...mapStores(useEditLayerStore),
    ...mapStores(useGlobalStore),
    ...mapState(useGlobalStore, ["user"]),
    displayedFeatures() {
      return this.tilesetProperties ? [{ id: this.layer.id, properties: this.tilesetProperties }] : this.features;
    },
    featureInfoTitle() {
      if (this.displayedFeatures.length > 1) {
        return `${this.layer.title} (${this.displayedFeatures.length})`;
      }

      return this.layer.title;
    },
    showTemplatesAndLinkedData() {
      return this.config && this.config.features && this.config.features.oldLinkedDataAndTemplate;
    },
    showNewTables() {
      return this.config && this.config.features && this.config.features.newTables;
    },
  },
  watch: {
    selectedFeatures: {
      handler(features) {
        if (this.layer.source_type === ELayerTypes.WFS) {
          this.features = this.getSelectedWfsFeatures(features);
        }
      },
      deep: true,
      immediate: true,
    },
    "position.marker": "fetchFeatures",
    "mapStore.selectedTimeSliderLayerId": "fetchFeatures",
    "mapStore.timeSliderDisplayMode": "fetchFeatures",
    "mapStore.timeSliderStartDate": "fetchFeatures",
    "mapStore.timeSliderStepSize": "fetchFeatures",
    "mapStore.timeSliderReferenceDate": "fetchFeatures",
    "mapStore.timeSliderPeriodDates": "fetchFeatures",
    "mapStore.layerFilters": {
      handler: "fetchFeatures",
      deep: true,
    },
  },
  mounted() {
    this.fetchFeatures();
  },
  beforeUnmount() {
    this.featureInfoRequest?.abort();
  },
  methods: {
    getSelectedWfsFeatures(selectedFeatures) {
      return selectedFeatures
        .filter((feature) => feature.get("layer_id") === this.layer.id)
        .map((feature) => {
          const geoJsonFeature = new GeoJSON().writeFeatureObject(feature);
          delete geoJsonFeature.properties.layer_id;
          delete geoJsonFeature.properties.cesiumOptions;

          return geoJsonFeature;
        });
    },
    /** Updates the details for the current selection and stops the previous request. */
    fetchFeatures() {
      this.featureInfoRequest?.abort();
      if (this.tilesetProperties || !this.position?.marker) {
        return;
      }

      this.onSelectRelatedTableObject(null);

      if (this.layer.source_type === ELayerTypes.WMS || this.layer.source_type === ELayerTypes.WMS_WFS) {
        this.featureInfoRequest = new AbortController();
        return this.fetchFeaturesFromWMS(this.featureInfoRequest.signal);
      }

      if (this.layer.source_type === ELayerTypes.WFS) {
        this.html = "";
        this.features = this.getSelectedWfsFeatures(this.selectedFeatures);
        return;
      }

      if (this.layer.source_type === ELayerTypes.WMTS) {
        this.featureInfoRequest = new AbortController();
        return this.fetchFeaturesFromWMTS(this.featureInfoRequest.signal);
      }
    },
    /**
     * Gets WMS details for the current map marker, including active time and layer filters.
     *
     * @param signal - Stops the request if the selection changes.
     */
    async fetchFeaturesFromWMS(signal) {
      const timeParameter = getWmsTimeParameter(this.mapStore, this.layer.id, this.layer.is_time_enabled === true);
      const filter = getLayerFilter(this.mapStore.layerFilters, this.layer.id);

      const wmsSource = new TileWMS({
        url: this.layer.url,
        servertype: this.layer.server_type,
        params: {
          LAYERS: this.layer.name,
          ...(timeParameter ? { TIME: timeParameter } : {}),
          ...(filter ? { FILTER: filter } : {}),
          TILED: true,
        },
      });

      const { coordinate, projection, resolution } = this.getWmsQuery();
      const url = wmsSource.getFeatureInfoUrl(coordinate, resolution, projection, {
        info_format: this.layer.use_html_info_format ? "text/html" : "application/json",
        feature_count: 100,
      });

      if (url) {
        await this.loadImageryFeatureInfo(url, signal);
      }
    },
    /** Returns the WMS request location for the selected point. */
    getWmsQuery() {
      const view = new View({
        center: this.position.center,
        zoom: this.position.zoom,
      });
      return { coordinate: this.position.marker, projection: "EPSG:28992", resolution: view.getResolution() };
    },
    /**
     * Reads the WMTS service settings and requests details for the tile at the map marker.
     *
     * @param signal - Stops both requests if the selection changes.
     */
    async fetchFeaturesFromWMTS(signal) {
      try {
        const capabilitiesUrl = new URL(this.layer.url);
        capabilitiesUrl.search = new URLSearchParams({ REQUEST: "GetCapabilities", SERVICE: "WMTS" }).toString();
        const response = await fetch(capabilitiesUrl, { ...this.getFetchParameters(), signal });
        if (!response.ok) {
          throw new Error(`Could not load WMTS capabilities (${response.status})`);
        }

        const capabilities = new WMTSCapabilities().read(await response.text());
        const projection = this.layer.projection;
        const options = optionsFromCapabilities(capabilities, {
          layer: this.layer.name,
          projection,
          ...(this.layer.format ? { format: this.layer.format } : {}),
          ...(this.layer.server_style ? { style: this.layer.server_style } : {}),
        });
        if (!options) {
          return;
        }

        const { tileGrid } = options;
        const coordinate = this.position.marker;
        const resolution = new View({ projection, resolutions: tileGrid.getResolutions() }).getResolutionForZoom(
          this.position.zoom,
        );
        const url = getWmtsFeatureInfoUrl(
          this.layer,
          tileGrid,
          options.matrixSet,
          options.style,
          coordinate,
          resolution,
          this.layer.use_html_info_format ? "text/html" : "application/json",
        );
        if (url) {
          await this.loadImageryFeatureInfo(url, signal);
        }
      } catch (error) {
        if (!signal.aborted) {
          console.error(error);
        }
      }
    },
    /**
     * Shows the HTML or feature list returned by the map service.
     *
     * @param url - The GetFeatureInfo URL.
     * @param signal - Keeps an old response from changing the current selection.
     */
    async loadImageryFeatureInfo(url, signal) {
      try {
        const response = await fetch(url, { ...this.getFetchParameters(), signal });
        if (!response.ok) {
          throw new Error(`Could not load feature information (${response.status})`);
        }

        if (this.layer.use_html_info_format) {
          const html = await response.text();
          if (!signal.aborted) {
            this.html = html;
            this.features = [];
          }
          return;
        }

        const data = await response.json();
        if (!signal.aborted) {
          this.html = "";
          this.features = data.features ?? [];
        }
      } catch (error) {
        if (!signal.aborted) {
          console.error(error);
        }
      }
    },
    setPosition(value) {
      this.$emit("set-position", value);
      this.globalStore.setPosition(value);
    },
    filterProperties(fetchedProperties) {
      if (this.layer.display_properties?.length) {
        return this.layer.display_properties.filter((p) => Object.keys(fetchedProperties).includes(p));
      }

      return Object.keys(fetchedProperties);
    },
    getFetchParameters() {
      if (this.layer.source && this.layer.source.authenticate && this.user && this.user.token) {
        return {
          headers: { Authorization: `Bearer ${this.user.token}` },
        };
      }

      return {};
    },
    getTemplatedPropertiesData(properties) {
      return {
        properties,
        position: this.position,
      };
    },
    onFit(value) {
      this.$emit("on-fit", value);
    },
    onSelectRelatedLinkedData(linkedDataIdAttributes) {
      this.$emit("select-related-linked-data", linkedDataIdAttributes);
    },
    onSelectRelatedTableObject(attr) {
      this.$emit("select-related-table-object", attr);
    },
    formatProperty(property) {
      if (this.layer.friendly_fields && this.layer.friendly_fields[property]) {
        return this.layer.friendly_fields[property];
      }

      return formatRawString(property);
    },
    async copyFeature(feature) {
      if (!navigator.clipboard) {
        console.error("Clipboard API not supported");
        return;
      }

      const properties = this.filterProperties(feature.properties);

      const featureData = properties.reduce((acc, item) => {
        acc[item] = feature.properties[item];
        return acc;
      }, {});

      const formattedText = Object.entries(featureData)
        .map(([key, value]) => `${key}: ${value}`)
        .join("\n");
      try {
        await navigator.clipboard.writeText(formattedText);
        this.onCopy[feature.id] = true;
      } catch (err) {
        console.error("Failed to copy:", err);
      }

      setTimeout(() => {
        this.onCopy[feature.id] = false;
      }, 1000);
    },
    checkCopyStatus(featureId) {
      return this.onCopy[featureId];
    },
    async selectFeature(feature) {
      const geoFeature = new GeoJSON().readFeature(feature);

      this.$emit("select-feature", geoFeature.getGeometry());
    },
    shouldHideSelectButton(feature) {
      if (
        feature &&
        feature.geometry &&
        (feature.geometry.type === "Polygon" || feature.geometry.type === "MultiPolygon")
      ) {
        return false;
      }

      return true;
    },
    toggleEditLayerMode(feature) {
      try {
        const geoFeature = new GeoJSON().readFeature(feature);

        if (this.editLayerStore.editLayerMode !== EditLayerMode.EDIT) {
          this.editLayerStore.setEditLayerMode(EditLayerMode.EDIT);
          this.editLayerStore.setHighlightedFeatureAndLayer({
            feature: geoFeature,
            layer: this.layer,
          });

          return;
        }

        this.editLayerStore.setEditLayerMode(EditLayerMode.NONE);
        this.editLayerStore.setHighlightedFeatureAndLayer(null);
      } catch (e) {
        console.error(e);
      }
    },
    showEditLayerButton(layer) {
      return (
        this.atlasFeatures.edit_layer_features &&
        this.user &&
        layer.can_write &&
        (layer.source_type === "WMS_WFS" || layer.source_type === "WFS")
      );
    },
  },
};
</script>

<style scoped>
.linked-data {
  padding: 0 8px 0 20px;
}

.template {
  padding: 0 8px 0 20px;
}

.table-wrapper + .table-wrapper {
  border-top: 1px solid var(--color-grey-50);
}

.table-wrapper td:first-child {
  width: 40%;
  color: var(--color-text-grey);
}

.table-wrapper td:last-child {
  padding-left: 20px;
}

.table-wrapper th,
.table-wrapper td {
  padding: 4px;
  vertical-align: top;
}

.border-bottom:not(:last-child) {
  border-bottom: 1px solid var(--color-grey-60);
  margin-bottom: 10px;
  padding-bottom: 10px;
}

.html {
  margin-left: 20px;
  margin-right: 20px;
}
</style>
