<template>
  <Accordion :value="isOpen ? 'related' : undefined" lazy>
    <RelatedTableAccordionPanel value="related" :title="linkedData.title" :result-count="numberMatched">
      <RelatedDataOverlay
        v-model:visible="overlayVisible"
        :title="computedTitle"
        :expandable="!loading && !error && features.length > 0 && displayProperties.length > 0"
        :path="selectedFeature ? [selectedFeature.label] : []"
        @navigate="returnToTable"
      >
        <template #details>
          <FeatureInfoDetails v-if="selectedFeature" :feature="selectedFeature" inside-overlay />
        </template>
        <span v-if="error">{{ error }}</span>
        <span v-if="loading">Bezig met laden...</span>
        <span v-if="!loading && !error && displayProperties.length === 0">Geen weergave beschikbaar.</span>
        <RelatedTableScroll v-if="!loading && !error && displayProperties.length > 0" :title="linkedData.title">
          <table class="linked-data-table">
            <thead>
              <tr>
                <th class="linked-data-header"></th>
                <th v-if="linkedData.use_detail_view" class="linked-data-header"></th>
                <th v-for="(property, i) in tableHeaders" :key="property" class="linked-data-header">
                  <StackSortableTableHeaderItem
                    :header-text="headerText(property)"
                    :property="displayProperties[i]"
                    :sort-stack="sortStack"
                    @sort="(column, ascending) => sortColumn(column, ascending)"
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="feature in features" :key="feature.id">
                <td class="linked-data-cell">
                  <button
                    v-if="feature.geometry"
                    v-tippy="{ placement: 'right' }"
                    class="iconbutton __small __round"
                    content="Bekijk op kaart"
                    aria-label="Bekijk op kaart"
                    @click="
                      showFeature(feature);
                      overlayVisible = false;
                    "
                  >
                    <MarkerIcon class="icon __small __marker" />
                  </button>
                </td>
                <td v-if="linkedData.use_detail_view" class="linked-data-cell">
                  <button
                    v-tippy="{ placement: 'right' }"
                    class="iconbutton __small __round"
                    content="Toon meer informatie"
                    aria-label="Toon meer informatie"
                    @click="selectRow(feature, $event.currentTarget)"
                  >
                    <InformationCircleIcon class="icon __small" />
                  </button>
                </td>
                <td v-for="property in displayProperties" :key="property" class="linked-data-cell">
                  <RichValue :data-key="property" :data-value="feature.properties[property]" />
                </td>
              </tr>
            </tbody>
          </table>
        </RelatedTableScroll>
      </RelatedDataOverlay>
    </RelatedTableAccordionPanel>
  </Accordion>
</template>

<script>
import FeatureInfoDetails from "./FeatureInfoDetails.vue";
import GeoJSON from "ol/format/GeoJSON";

import RelatedTableAccordionPanel from "./related-tables/RelatedTableAccordionPanel.vue";
import StackSortableTableHeaderItem from "./StackSortableTableHeaderItem.vue";
import { getGeometryCenterCoordinates } from "@/utils/geometry-helpers";
import MarkerIcon from "@/assets/icons/marker-icon.svg";
import InformationCircleIcon from "@/assets/icons/information-circle-icon.svg";
import { formatRawString } from "@/utils/string-helpers";
import { getDataAccessErrorMessage } from "@/utils/auth";
import RichValue from "@/components/RichValue.vue";
import RelatedTableScroll from "@/components/related-tables/RelatedTableScroll.vue";
import { focusAfterUpdate } from "@/composables/useRelatedTableHistory";
import { getRowLabel } from "@/components/related-tables/utils";
import RelatedDataOverlay from "@/components/related-tables/RelatedDataOverlay.vue";

export default {
  name: "LinkedDataTable",
  components: {
    RichValue,
    RelatedTableScroll,
    FeatureInfoDetails,
    RelatedDataOverlay,
    InformationCircleIcon,
    MarkerIcon,
    RelatedTableAccordionPanel,
    StackSortableTableHeaderItem,
  },
  props: {
    linkedData: Object,
    isOpen: Boolean,
    overallFilter: Object,
    position: Object,
    user: Object,
  },
  emits: ["set-position", "on-fit", "select-feature-details"],
  data() {
    return {
      overlayVisible: false,
      selectedFeature: null,
      features: [],
      fetchedDisplayProperties: [],
      loading: false,
      error: "",
      numberMatched: null,
      sortStack: [],
    };
  },
  computed: {
    computedTitle() {
      if (this.numberMatched !== null) {
        return `${this.linkedData.title} (${this.numberMatched})`;
      }

      return this.linkedData.title;
    },
    displayProperties() {
      if (this.linkedData.headers.length) {
        return this.fetchedDisplayProperties.slice(0, this.linkedData.headers.length);
      }

      return this.fetchedDisplayProperties;
    },
    tableHeaders() {
      if (this.linkedData.headers.length) {
        return this.linkedData.headers;
      }

      if (this.linkedData.display_properties.length) {
        return Object.keys(this.features[0].properties).slice(0, this.linkedData.display_properties.length);
      }

      return Object.keys(this.features[0].properties);
    },
  },
  watch: {
    "overallFilter.value": "fetchFeatures",
    sortStack: {
      handler() {
        this.fetchFeatures();
      },
      deep: true,
    },
  },
  mounted() {
    this.fetchFeatures();
  },
  methods: {
    async fetchFeatures() {
      this.loading = true;
      this.error = "";

      const params = new URLSearchParams([
        ["service", "WFS"],
        ["version", "1.0.0"],
        ["request", "GetFeature"],
        ["typename", this.linkedData.name],
        ["outputFormat", "application/json"],
        ["maxFeatures", "5000"],
      ]);

      if (this.overallFilter) {
        params.set("cql_filter", `${this.overallFilter.key} = '${this.overallFilter.value}'`);
      }

      if (this.sortStack.length > 0) {
        let sortString = [];

        this.sortStack.forEach((attr) => {
          sortString.push(`${attr.id} ${attr.asc ? "A" : "D"}`);
        });

        params.set("sortBy", sortString);
      }

      try {
        const url = new URL(this.linkedData.url);
        url.search = params.toString();

        const result = await fetch(url.toString(), this.getFetchParameters());

        if (!result.ok) {
          if (result.status === 401 || result.status === 403) {
            this.error = getDataAccessErrorMessage(this.user);
          } else {
            this.error = "Er is een fout opgetreden tijdens het ophalen van de gegevens.";
          }

          this.loading = false;
          return;
        }

        const data = await result.json();

        this.features = data.features;
        this.numberMatched = data.numberMatched ?? data.features.length;

        if (this.fetchedDisplayProperties.length === 0 && data.features.length > 0) {
          // cache first retrieval of properties into this.fetchedDisplayProperties
          const fetchedProperties = Object.keys(data.features[0].properties);

          this.fetchedDisplayProperties =
            this.linkedData.display_properties.length > 0 ? this.linkedData.display_properties : fetchedProperties;
        }
      } catch (e) {
        console.error(e);
        this.error = "Er is een fout opgetreden tijdens het ophalen van de gegevens.";
        this.features = [];
        this.fetchedDisplayProperties = [];
        this.searchProperties = [];
        this.numberMatched = 0;
      }

      this.loading = false;
    },
    showFeature(feature) {
      const geometry = new GeoJSON().readFeature(feature).getGeometry();
      const center = getGeometryCenterCoordinates(geometry);

      this.$emit("set-position", {
        ...this.position,
        marker: center,
        zoom: 19,
      });

      this.$emit("on-fit", geometry.getExtent());
    },
    getFetchParameters() {
      if (this.linkedData.source && this.linkedData.source.authenticate && this.user && this.user.token) {
        return {
          headers: { Authorization: `Bearer ${this.user.token}` },
        };
      }

      return {};
    },
    returnToTable() {
      const button = this.selectedFeature?.button;
      this.selectedFeature = null;
      if (this.overlayVisible) return focusAfterUpdate(button);
    },
    selectRow(feature, button) {
      const details = {
        title: this.linkedData.title,
        properties: feature.properties,
        detailViewFields: this.getDetailViewFields(feature),
      };
      if (this.overlayVisible) {
        this.selectedFeature = {
          ...details,
          button,
          label: getRowLabel(feature.properties, this.displayProperties, this.linkedData.title),
        };
        return;
      }
      this.$emit("select-feature-details", details, button);
    },
    getDetailViewFields(feature) {
      if (this.linkedData.detail_view_fields?.length > 0) {
        return this.linkedData.detail_view_fields;
      }

      return Object.keys(feature.properties);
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
    headerText(property) {
      if (this.linkedData.friendly_fields && this.linkedData.friendly_fields[property]) {
        return this.linkedData.friendly_fields[property];
      }

      return formatRawString(property);
    },
  },
};
</script>

<style scoped>
.linked-data-table {
  font-size: var(--font-size-small);
  border-collapse: separate;
  border-spacing: 0;
  width: 100%;
}

.linked-data-cell {
  padding: 4px;
  text-align: left;
  height: 30px;
  border-bottom: 1px solid var(--color-grey-60);
}

.linked-data-table tbody tr:hover {
  background-color: var(--color-grey-40);
}

.linked-data-header {
  font-weight: var(--font-weight-normal);
  color: var(--color-text-grey);
  padding: 8px 4px;
  border-bottom: 1px solid var(--color-grey-60);
  text-align: left;
}
</style>
