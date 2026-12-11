<template>
  <Spinner v-if="isInitializing" />
  <div v-else-if="initializationError">{{ initializationError }}</div>
  <div v-else class="filter-table-container">
    <div class="filter-container">
      <div class="toggle-filter-container">
        <switch-slider
          :initial-checked-status="showFilters"
          :aria-label="`${showFilters ? 'Deactiveer' : 'Activeer'} filters voor laag ${layer.title}`"
          @toggle-switch="toggleFilters()"
        />
        <div>{{ showFilters ? "Deactiveer" : "Activeer" }} filters voor {{ layer.title.toLowerCase() }}</div>
      </div>
      <div v-if="showFilters" class="filter-padding filter-grid">
        <div>
          <label for="selected_columns" class="filter-label-padding tw-pt-2">Kolom(men) om op te filteren</label>
          <multi-select
            id="selected_columns"
            v-model="selectedFilterProperties"
            :style="{ maxWidth: 'clamp(200px,100%,400px)', minWidth: 'clamp(200px, 100%, 400px)' }"
            :options="filterPropertyOptions"
            option-label="label"
            option-value="value"
            :placeholder="'Kies kolom(men)'"
            filter
            display="chip"
            filter-placeholder="Zoek kolom"
            :pt="{
              label: {
                class: ['!tw-flex tw-flex-wrap'],
              },
            }"
          />
        </div>
        <div v-if="selectedFilterProperties" class="selected-filter-container">
          <div v-for="property in selectedFilterProperties" :key="property">
            <FilterSelect
              :map-id="mapId"
              :layer-id="layer.id"
              :filter-options="filterOptions[property]"
              :field-filters="fieldFilters"
              :filter-property="property"
              :filter-property-type="filterPropertyTypes[property]"
              :filter-property-display-name="headerText(property)"
              @on-filter-change="(v) => setFieldFilters(v, property)"
            />
          </div>
        </div>
      </div>
    </div>

    <Spinner v-if="loading" />
    <div v-else-if="error && errorMessage">{{ errorMessage }}</div>
    <div v-else-if="error">Er is iets fout gegaan bij het ophalen van de data...</div>
    <div v-else>
      <table-list class="table table-wrapper table-border table-margin">
        <table>
          <thead>
            <tr>
              <th></th>
              <th v-for="property in displayProperties" :key="property">
                <StackSortableTableHeaderItem
                  :header-text="headerText(property)"
                  :property="property"
                  :sort-stack="sortStack"
                  @sort="(column, ascending) => sortColumn(column, ascending)"
                />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="feature in featureCollection.features" :key="feature.id">
              <td>
                <button
                  v-if="feature.geometry"
                  v-tippy="{ placement: 'right' }"
                  class="iconbutton __small __round"
                  content="Bekijk op kaart"
                  aria-label="Bekijk op kaart"
                  @click="() => showFeature(feature)"
                >
                  <MarkerIcon class="icon __small __marker" />
                </button>
              </td>
              <td v-for="property in displayProperties" :key="property">
                <RichValue :data-key="property" :data-value="feature.properties[property]" />
              </td>
            </tr>
          </tbody>
        </table>
      </table-list>
      <div class="tw-flex tw-flex-col md:tw-flex-row tw-justify-center md:tw-relative">
        <p v-if="numberMatched !== null" class="total-results md:tw-left-0 md:tw-absolute">
          {{ numberMatched }} {{ numberMatched === 1 ? "resultaat" : "resultaten" }}
        </p>
        <Paginator
          :template="{
            '640px': 'FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink',
            default: 'FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown',
          }"
          :current-page-report-template="'({currentPage} van {totalPages})'"
          :rows="pageState.rows"
          :total-records="numberMatched"
          :first="pageState.page * pageState.rows - 1 + pageState.rows"
          :rows-per-page-options="[10, 20, 30, 50, 100]"
          @page="updatePageState"
        ></Paginator>
      </div>
    </div>
  </div>
</template>

<script>
import TableList from "./TableList.vue";
import FilterSelect from "./FilterSelect.vue";
import SwitchSlider from "./SwitchSlider.vue";
import MarkerIcon from "../assets/icons/marker-icon.svg";
import { getFetchParameters } from "../utils/auth";
import StackSortableTableHeaderItem from "@/components/StackSortableTableHeaderItem.vue";
import { formatRawString } from "@/utils/string-helpers";
import RichValue from "@/components/RichValue.vue";
import Spinner from "@/components/Spinner.vue";
import { useMapStore } from "@/stores/map_store";
import { isNull, not, within } from "ol/format/filter";
import { useToast } from "primevue";
import { getWfsTimeFilter } from "@/utils/wms-time";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { parseWfsDescribeFeatureType } from "@/utils/wfs-describe-feature-type";
import { ELayerFilterSource } from "@/types/mapStore";

export default {
  name: "FeatureTable",
  components: {
    RichValue,
    StackSortableTableHeaderItem,
    TableList,
    MarkerIcon,
    FilterSelect,
    SwitchSlider,
    Spinner,
  },
  props: {
    layer: Object,
    position: Object,
    searchValue: String,
    mapId: String,
    selectedArea: Object,
    user: Object,
  },
  emits: ["download-pending", "show-feature-on-map"],
  data() {
    return {
      featureCollection: {
        features: [],
      },
      displayProperties: [],
      fieldFilters: {},
      selectedFilterProperties: [],
      showFilters: false,
      filters: {},
      filterProperties: [],
      filterPropertyTypes: {},
      availableProperties: [],
      filterOptions: {},
      filterFeatures: {},
      numberMatched: null,
      featureRequestId: 0,
      sortStack: [],
      searchProperties: [],
      pageState: {
        page: 0,
        first: 20,
        rows: 20,
        pageCount: 4,
      },
      initializationError: null,
      isInitializing: true,
      error: false,
      errorMessage: null,
      loading: false,
      store: null,
      isInitialized: false,
      isDownloadPending: false,
      toast: useToast(),
      WFS_FORMAT_MAP: {
        CSV: { wfsFormat: "csv", extension: ".csv" },
        "ESRI Shapefile": { wfsFormat: "shape-zip", extension: ".shp.zip" },
        GeoJSON: { wfsFormat: "application/json", extension: ".geojson" },
        GeoPackage: { wfsFormat: "geopkg", extension: ".gpkg" },
        GPKG: { wfsFormat: "geopkg", extension: ".gpkg" }, // Alias for GeoPackage
        GML: { wfsFormat: "GML3", extension: ".gml" },
      },
    };
  },
  computed: {
    filterPropertyOptions() {
      return this.filterProperties.map((property) => ({
        label: this.headerText(property),
        value: property,
      }));
    },
  },
  watch: {
    searchValue() {
      const layerFilter = this.store.layerFilters[this.layer.id];

      if (this.searchValue && layerFilter?.source === ELayerFilterSource.Legend) {
        this.store.updateSearchFilterForLayer(this.layer.id, [], "");
      }

      // If searchValue gets deleted or removed, set searchValue to an empty string
      if (!this.searchValue && layerFilter?.source !== ELayerFilterSource.Legend) {
        this.store.updateSearchFilterForLayer(this.layer.id, [], "");
      }

      this.fetchFeatures();
    },
    selectedArea: "fetchFeatures",
    "store.selectedTimeSliderLayerId": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderDisplayMode": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderStepSize": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderReferenceDate": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderPeriodDates": {
      handler: "fetchFeaturesForTimeSliderChange",
      deep: true,
    },
    "store.timeSliderMinDate": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderMaxDate": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderCapabilitiesLoading": "fetchFeaturesForTimeSliderChange",
    "store.timeSliderCapabilitiesError": "fetchFeaturesForTimeSliderChange",
    filter: "fetchFeatures",
    fieldFilters: {
      handler() {
        this.showFilters = !!Object.keys(this.fieldFilters).length;

        if (!this.isInitialized) {
          return;
        }

        this.fetchFeatures();
      },
      deep: true,
    },
    pageState: "fetchFeatures",
    sortStack: {
      handler() {
        this.fetchFeatures();
      },
      deep: true,
    },
    selectedFilterProperties(newValue, oldValue) {
      const listWithRemovedFilters = oldValue.filter((value) => !newValue.includes(value));
      const newFilterProperty = newValue.filter((value) => !oldValue.includes(value));

      newFilterProperty.map((newFilterProperty) => {
        this.getFilterOptions(newFilterProperty);
      });

      listWithRemovedFilters.map((removedFilter) => {
        this.removeFilter(removedFilter);
      });
    },
    isDownloadPending(isPending) {
      // Emit event to parent when download state changes
      this.$emit("download-pending", isPending);
    },
  },
  async created() {
    this.store = useMapStore(this.mapId);

    const hasFilterProperties = await this.fetchFilterProperties();
    if (!hasFilterProperties) {
      this.initializationError = "Er is iets fout gegaan bij het ophalen van de filterconfiguratie.";
      this.isInitializing = false;
      return;
    }

    await this.fetchSearchProperties();

    const filters = this.store.getFiltersForLayer(this.layer.id);

    this.showFilters = !!Object.keys(filters).length;

    this.fieldFilters = filters;

    this.selectedFilterProperties = Object.keys(filters);

    this.store.$subscribe((_, state) => {
      // Keep DataPanel controls in sync with panel filters.
      // Legend filters keep `filters` empty and are applied separately when fetching data.
      if (state.layerFilters[this.layer.id]) {
        this.fieldFilters = state.layerFilters[this.layer.id]?.filters || {};
        this.selectedFilterProperties = Object.keys(state.layerFilters[this.layer.id]?.filters || {});
      }
    });

    this.isInitialized = true;

    await this.fetchFeatures();
    this.isInitializing = false;
  },
  methods: {
    async fetchFeatures() {
      const requestId = ++this.featureRequestId;
      this.error = false;
      this.errorMessage = null;
      this.loading = true;

      const params = new URLSearchParams([
        ["service", "WFS"],
        ["version", "2.0.0"],
        ["request", "GetFeature"],
        ["typeNames", this.layer.name],
        ["outputFormat", "application/json"],
        ["count", this.pageState.rows],
        ["startIndex", this.pageState.rows * this.pageState.page],
      ]);

      const additionalFilters = [];

      const layerFilter = this.store.layerFilters[this.layer.id];

      if (this.searchValue && this.searchProperties.length > 0 && layerFilter?.source !== ELayerFilterSource.Legend) {
        this.store.updateSearchFilterForLayer(this.layer.id, this.searchProperties, this.searchValue);
      }

      if (this.selectedArea) {
        additionalFilters.push(within("geom", this.selectedArea, "EPSG:28992"));
      }

      const timeFilter = getWfsTimeFilter(this.store, this.layer);

      if (timeFilter) {
        additionalFilters.push(timeFilter);
      }

      const filter = getLayerFilter(this.store.layerFilters, this.layer.id, undefined, additionalFilters);
      if (filter) {
        if (encodeURIComponent(filter).length > 32000) {
          this.error = true;
          this.errorMessage =
            "Het geselecteerde gebied is momenteel te complex om te gebruiken als filter. Probeer een eenvoudiger gebied te selecteren of verklein het bestaande gebied.";
          this.loading = false;
          return;
        }
        params.set("FILTER", filter);
      }

      if (this.sortStack.length > 0) {
        let sortString = [];

        this.sortStack.map((attr) => {
          sortString.push(`${attr.id} ${attr.asc ? "A" : "D"}`);
        });

        params.set("sortBy", sortString);
      }

      try {
        const url = new URL(this.layer.url);
        url.search = params.toString();

        const fetchParams = getFetchParameters(this.layer, this.user);
        const result = await fetch(url.toString(), fetchParams);
        if (!result.ok) throw new Error(`WFS GetFeature request failed with status ${result.status}`);

        const data = await result.json();
        const numberMatched =
          this.getNumericFeatureCount(data.numberMatched ?? data.totalFeatures) ??
          (await this.fetchFeatureCount(params));
        // Ignore a response when a newer table request has already started.
        if (requestId !== this.featureRequestId) return;

        this.featureCollection = data;
        this.numberMatched = numberMatched;
      } catch (e) {
        if (requestId !== this.featureRequestId) return;

        console.error(e);
        this.error = true;
        this.featureCollection = { features: [] };
        this.searchProperties = [];
        this.numberMatched = 0;
      }

      if (requestId === this.featureRequestId) {
        this.loading = false;
      }
    },
    /**
     * Loads the feature schema used to configure the table and filters.
     * @returns Whether the schema was loaded successfully.
     */
    async fetchFilterProperties() {
      const params = new URLSearchParams([
        ["service", "WFS"],
        ["version", "2.0.0"],
        ["request", "DescribeFeatureType"],
        ["typeNames", this.layer.name],
      ]);

      try {
        const url = new URL(this.layer.url);
        url.search = params.toString();
        const result = await fetch(url.toString(), getFetchParameters(this.layer, this.user));
        if (!result.ok) throw new Error(`DescribeFeatureType request failed with status ${result.status}`);

        const properties = parseWfsDescribeFeatureType(this.layer.name, await result.text());
        if (properties.length === 0)
          throw new Error("DescribeFeatureType response does not contain feature properties");

        const fetchedProperties = properties.map((property) => property.name);
        this.filterPropertyTypes = Object.fromEntries(properties.map((property) => [property.name, property.type]));
        this.availableProperties = fetchedProperties;
        this.displayProperties =
          this.layer.display_properties.length > 0
            ? this.layer.display_properties.filter((property) => fetchedProperties.includes(property))
            : fetchedProperties;

        this.filterProperties = [...this.displayProperties];
        return true;
      } catch (e) {
        console.error(e);
        this.displayProperties = [];
        this.searchProperties = [];
        return false;
      }
    },
    fetchFeaturesForTimeSliderChange() {
      if (!this.store || !this.isInitialized) {
        return;
      }

      if (this.pageState.page !== 0) {
        this.pageState = {
          ...this.pageState,
          page: 0,
        };
        return;
      }

      this.fetchFeatures();
    },
    async fetchSearchProperties() {
      if (this.layer.search_properties && this.layer.search_properties.length > 0) {
        this.searchProperties = this.layer.search_properties;
        return;
      }

      this.searchProperties = this.availableProperties.filter(
        (property) => this.filterPropertyTypes[property] === "string",
      );
    },
    getNumericFeatureCount(value) {
      const numberMatched = typeof value === "number" ? value : Number(value);
      return Number.isFinite(numberMatched) ? numberMatched : null;
    },
    /**
     * Requests the number of matching WFS features without downloading the features themselves.
     * @param featureParams - The GetFeature parameters used for the current table request.
     * @returns The number of matching features, or null when the server does not provide it.
     */
    async fetchFeatureCount(featureParams) {
      try {
        const params = new URLSearchParams(featureParams);
        params.delete("count");
        params.delete("startIndex");
        params.delete("sortBy");
        params.set("resultType", "hits");

        const url = new URL(this.layer.url);
        url.search = params.toString();

        const result = await fetch(url.toString(), getFetchParameters(this.layer, this.user));
        if (!result.ok) return null;

        const responseBody = await result.text();
        try {
          const data = JSON.parse(responseBody);
          return this.getNumericFeatureCount(data.numberMatched ?? data.totalFeatures);
        } catch {
          const numberMatched = responseBody.match(/\bnumberMatched=["'](\d+)["']/)?.[1];
          return this.getNumericFeatureCount(numberMatched);
        }
      } catch (e) {
        console.error(e);
        return null;
      }
    },
    getWFSDownloadUrl(outputFormat) {
      const params = new URLSearchParams([
        ["service", "WFS"],
        ["version", "2.0.0"],
        ["request", "GetFeature"],
        ["typeNames", this.layer.name],
        ["outputFormat", outputFormat],
      ]);

      const additionalFilters = [];

      const layerFilter = this.store.layerFilters[this.layer.id];

      if (this.searchValue && this.searchProperties.length > 0 && layerFilter?.source !== ELayerFilterSource.Legend) {
        this.store.updateSearchFilterForLayer(this.layer.id, this.searchProperties, this.searchValue);
      }

      if (this.selectedArea) {
        additionalFilters.push(within("geom", this.selectedArea, "EPSG:28992"));
      }

      const timeFilter = getWfsTimeFilter(this.store, this.layer);
      if (timeFilter) {
        additionalFilters.push(timeFilter);
      }

      const filter = getLayerFilter(this.store.layerFilters, this.layer.id, undefined, additionalFilters);
      if (filter) {
        if (encodeURIComponent(filter).length > 32000) {
          return null;
        }
        params.set("FILTER", filter);
      }

      if (this.sortStack.length > 0) {
        let sortString = [];

        this.sortStack.map((attr) => {
          sortString.push(`${attr.id} ${attr.asc ? "A" : "D"}`);
        });

        params.set("sortBy", sortString);
      }

      const url = new URL(this.layer.url);
      url.search = params.toString();

      return url.toString();
    },
    showDownloadError(detail) {
      this.toast.add({
        severity: "error",
        summary: "Downloaden mislukt",
        detail: detail,
        life: 5000,
      });
    },
    // Helper function to download a blob from a URL
    async downloadBlobFromUrl(url, downloadFilename) {
      const fetchParams = getFetchParameters(this.layer, this.user);
      const res = await fetch(url, fetchParams);
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error("De export is te groot. Selecteer een kleiner gebied.");
        }
        throw new Error(`Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = downloadFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    },
    async download(outputFormat) {
      if (!this.layer.is_exportable) {
        this.showDownloadError("Deze kaartlaag is niet exporteerbaar.");
        return;
      }

      this.isDownloadPending = true;
      this.error = false;

      const formatInfo = this.WFS_FORMAT_MAP[outputFormat];
      if (!formatInfo) {
        this.showDownloadError("Onbekend downloadformaat.");
        this.isDownloadPending = false;
        return;
      }

      const wfsFormat = formatInfo.wfsFormat;

      try {
        let url = this.getWFSDownloadUrl(wfsFormat);
        if (!url) {
          throw new Error(
            "Het geselecteerde gebied is momenteel te complex om te gebruiken als filter. Probeer een eenvoudiger gebied te selecteren of verklein het bestaande gebied.",
          );
        }

        // CSV requires specific format options
        if (outputFormat === "CSV") {
          const urlObj = new URL(url);
          urlObj.searchParams.set("format_options", "csvseparator:semicolon");
          url = urlObj.toString();
        }

        const filename = this.layer.title
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9-]/gi, "")
          .toLowerCase();

        await this.downloadBlobFromUrl(url, `${filename}${formatInfo.extension}`);
      } catch (e) {
        console.error("Er is iets fout gegaan bij het downloaden", e);
        this.showDownloadError(e.message || "Er is iets fout gegaan bij het downloaden. Probeer het opnieuw.");
      } finally {
        this.isDownloadPending = false;
      }
    },
    /** Keeps the coordinate system of the WFS response when choosing a feature. */
    showFeature(feature) {
      const { crs } = this.featureCollection;
      this.$emit("show-feature-on-map", crs && !feature.crs ? { ...feature, crs } : feature);
    },
    sortColumn(column, ascending) {
      const index = this.sortStack.findIndex((item) => item.id === column);

      if (ascending !== null) {
        // If ascending is not null, either add or update the sortStack
        if (index === -1) {
          // If column doesn't exist, add it
          this.sortStack.push({ id: column, asc: ascending });
        } else {
          // If column exists, update it if necessary
          if (this.sortStack[index].asc !== ascending) {
            this.sortStack[index].asc = ascending;
          }
        }
      } else {
        // If ascending is null, remove the column from sortStack if it exists
        if (index !== -1) {
          this.sortStack.splice(index, 1);
        }
      }
    },
    async fetchFilterOptionsForProperty(property) {
      const params = new URLSearchParams([
        ["service", "WFS"],
        ["version", "2.0.0"],
        ["request", "GetFeature"],
        ["typeNames", this.layer.name],
        ["outputFormat", "application/json"],
        ["propertyName", property],
        ["sortBy", property],
      ]);
      const filter = getLayerFilter({}, this.layer.id, undefined, [not(isNull(property))]);
      if (filter) {
        params.set("FILTER", filter);
      }
      try {
        const url = new URL(this.layer.url);
        url.search = params.toString();

        const result = await fetch(url.toString(), getFetchParameters(this.layer, this.user));

        if (result.ok) {
          const data = await result.json();
          return data.features;
        }
      } catch (e) {
        console.error(e);
      }

      return [];
    },
    async getFilterOptions(property) {
      if (this.filterOptions[property]) {
        return this.filterOptions[property];
      }

      if (["int", "number", "date", "date-time", "time"].includes(this.filterPropertyTypes[property])) {
        return;
      }

      const fetchedFeatureFilters = await this.fetchFilterOptionsForProperty(property);
      // Extract the unique values from the fetched features
      const filters = Array.from(new Set(fetchedFeatureFilters.map((feature) => feature.properties[property]))).filter(
        (filter) => filter !== null && (typeof filter !== "string" || filter.trim() !== ""),
      );

      this.filterOptions[property] = ["Leeg", ...filters];
    },
    setFieldFilters(v) {
      this.fieldFilters = v;

      this.store.updateFiltersForLayer(this.layer.id, v);
    },
    toggleFilters() {
      this.showFilters = !this.showFilters;

      if (this.showFilters) {
        this.filterFeatures = this.featureCollection.features;
      }

      if (!this.showFilters) {
        this.store.updateFiltersForLayer(this.layer.id, {});
      }
    },
    removeFilter(filter) {
      if (filter in this.fieldFilters) {
        delete this.fieldFilters[filter];
        this.store.updateFiltersForLayer(this.layer.id, this.fieldFilters);
        this.fetchFeatures();
      }
    },
    headerText(property) {
      if (this.layer.friendly_fields && this.layer.friendly_fields[property]) {
        return this.layer.friendly_fields[property];
      }

      return formatRawString(property);
    },
    updatePageState(updatedPageState) {
      this.pageState = updatedPageState;
    },
  },
};
</script>

<style scoped>
.filter-table-container {
  display: flex;
  flex-flow: column;
  max-width: 100%;
  max-height: calc(100 * var(--vh) - 10rem);
}

.filter-container {
  flex: 0 1 auto;
}

.table-wrapper td:first-child {
  width: var(--width-button-large);
  padding-left: 4px;
}

tbody > tr:hover {
  background-color: var(--color-grey-40);
}

.table-border {
  border: solid 1px var(--color-grey-60);
  border-radius: 6px;
}

.table-margin {
  margin-top: 20px;
}

.filter-label-padding {
  padding-left: 8px;
}

.selected-filter-container {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  flex-wrap: wrap;
}

.filter-padding {
  padding-top: 10px;
}

.filter-grid {
  display: grid;
  grid-template-columns: clamp(200px, 35%, 400px) auto;
  grid-template-rows: auto;
  grid-gap: 1rem;
  align-items: start;
}

@media (max-width: 576px) {
  .filter-grid {
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: auto;
    grid-gap: 1rem;
  }

  .selected-filter-container {
    justify-content: flex-start;
    flex-direction: column;
  }
}

.toggle-filter-container {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  gap: 6px;
}

.total-results {
  margin-bottom: 0;
}
</style>
