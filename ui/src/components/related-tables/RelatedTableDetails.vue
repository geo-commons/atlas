<template>
  <div class="tw-p-2">
    <div v-if="!insideOverlay" class="tw-flex tw-items-center tw-gap-3 tw-mx-2 tw-mb-4">
      <button
        v-tippy
        type="button"
        class="iconbutton __normal __outline"
        :aria-label="backLabel"
        :content="backLabel"
        @click="back"
      >
        <ArrowLeftIcon aria-hidden="true" />
      </button>
      <div class="tw-min-w-0">
        <h3 class="tw-m-0 tw-text-base">{{ selectedRelatedTableAttributes.label }}</h3>
        <button
          v-if="navigationDepth > 1"
          type="button"
          class="text-button tw-text-sm tw-underline"
          @click="closeRelatedTableDetails"
        >
          Terug naar overzicht
        </button>
      </div>
    </div>

    <div v-if="!loading && !errorMessage">
      <div class="tw-px-2">
        <table-list>
          <table>
            <tbody>
              <tr v-for="(value, index) in tableItems" :key="index">
                <td>
                  {{ formatFriendlyFieldLabel(value, relatedTable?.friendly_fields) }}
                </td>
                <td>
                  <RichValue
                    :data-key="getResolvedKey(value)"
                    :data-value="fetchDot(value, relatedTableData)"
                    position="left"
                  />
                </td>
              </tr>
              <tr v-for="property in Object.keys(templateFields)" :key="property">
                <td>
                  {{ formatRawString(property) }}
                </td>
                <td>
                  <MarkdownTemplate :source="templateFields[property]" :data="relatedTableData" />
                </td>
              </tr>
            </tbody>
          </table>
        </table-list>
      </div>

      <Accordion
        v-if="feature !== null && relatedTables.length > 0"
        :value="[0]"
        multiple
        class="tw-mx-2 [--table-inset:1rem]"
      >
        <RelatedTableList
          v-for="(table, key) in relatedTables"
          :key="key"
          :value="key"
          :table-feature="feature"
          :inside-overlay="insideOverlay"
          :related-table="table.to_table"
          :field-mapping="table.field_mapping"
          :related-table-title="table.related_table_title ? table.related_table_title : table.to_table.title"
          :position="position"
          @select-related-table-object="onSelectRelatedTableObject"
        />
      </Accordion>
    </div>
    <div v-else-if="loading" class="tw-px-2 tw-mt-4 tw-flex tw-justify-center tw-items-center">
      <ProgressSpinner stroke-width="2" style="width: 48px; height: 48px" />
    </div>
    <div v-else-if="errorMessage" class="tw-mt-4 tw-mb-2 tw-px-2">
      <Message severity="error">{{ errorMessage }}</Message>
    </div>
    <div v-else class="tw-mt-4 tw-mb-2 tw-px-2">
      <Message severity="secondary">Geen resultaat gevonden.</Message>
    </div>
  </div>
</template>

<script setup lang="ts">
import ArrowLeftIcon from "@/assets/icons/arrow-left-icon.svg";
import { computed, onMounted, ref } from "vue";
import { ICqlFilterEntry, IRelatedTable, IRelatedTableSelection, SourceType } from "@/types/related-table";
import { renderCqlTemplate, renderTemplate } from "@/utils/template-renderer";
import TableList from "@/components/TableList.vue";
import { formatFriendlyFieldLabel, formatRawString, getResolvedKey } from "@/utils/string-helpers";
import RichValue from "@/components/RichValue.vue";
import RelatedTableList from "@/components/related-tables/RelatedTableList.vue";
import fetchDot from "fetch-dot";
import MarkdownTemplate from "@/components/MarkdownTemplate.vue";
import { IPosition } from "@/types/map";
import { getDataAccessErrorMessage } from "@/utils/auth";
import { useGlobalStore } from "@/stores";

const props = withDefaults(
  defineProps<{
    selectedRelatedTableAttributes: IRelatedTableSelection;
    position: IPosition;
    insideOverlay?: boolean;
    navigationDepth?: number;
    backLabel?: string;
  }>(),
  { navigationDepth: 1, backLabel: "Terug naar overzicht" },
);

const globalStore = useGlobalStore();

const emit = defineEmits<{
  (e: "back"): void;
  (e: "close-related-table-details"): void;
  (e: "select-related-table-object", type: IRelatedTableSelection): void;
}>();

const relatedTableData = ref<Record<string, string>>({});
const relatedTable = ref<IRelatedTable>();
const relatedTables = ref<IRelatedTable[]>([]);
const feature = ref<Record<string, string> | null>(null);
const loading = ref<boolean>(false);
const errorMessage = ref<string | null>(null);

const tableItems = computed(() => {
  if (relatedTable.value?.detail_display_properties && relatedTable.value?.detail_display_properties.length > 0) {
    return relatedTable.value.detail_display_properties;
  }

  const firstItem = relatedTableData.value;
  return firstItem ? Object.keys(firstItem).filter((key) => key !== "x" && key !== "y") : [];
});

const templateFields = computed<Record<string, string>>(() => {
  if (relatedTable.value?.template_fields) {
    return {
      ...relatedTable.value.template_fields,
    };
  }

  return {};
});

const back = () => {
  emit("back");
};

const closeRelatedTableDetails = () => {
  emit("close-related-table-details");
};

const onSelectRelatedTableObject = (attr: IRelatedTableSelection) => {
  emit("select-related-table-object", attr);
};

const getRestData = async (table: IRelatedTable, item: any) => {
  const fullUrl = `${table.source.url}${table.detail_endpoint}`;
  const renderedUrl = renderTemplate(fullUrl, item);

  try {
    const response = await fetch(renderedUrl);

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error(getDataAccessErrorMessage(globalStore.user));
      }

      let error = `Er is een onbekende fout opgetreden bij het ophalen van de gegevens. Probeer het later opnieuw. HTTP Status: ${response.status}`;

      try {
        const errorResponse = await response.json();

        if (table.detail_error_property) {
          error = fetchDot(table.detail_error_property, errorResponse) ?? error;
        }
      } catch {
        // Response body was not JSON, ignore and use default message
      }

      throw new Error(error);
    }

    const data = await response.json();
    return table.detail_property ? fetchDot(table.detail_property, data) : data;
  } catch (error) {
    errorMessage.value = (error as Error).message;
    return [];
  }
};

const getOwsData = async (table: IRelatedTable, item: any) => {
  const params = new URLSearchParams([
    ["service", "WFS"],
    ["version", "1.0.0"],
    ["request", "GetFeature"],
    ["typename", table.layer_name],
    ["outputFormat", "application/json"],
    ["maxFeatures", "5000"],
  ]);

  if (table.detail_cql_filters.length > 0) {
    let replacedFilters: string[] = [];
    table.detail_cql_filters.forEach((filterObject: ICqlFilterEntry) => {
      const filterValue = item[filterObject.key];
      if (filterValue) {
        const replaceValue = renderCqlTemplate(filterObject.cql_filter, item);
        replacedFilters.push(replaceValue);
      }
    });
    const joinedFilters = replacedFilters.join(" AND ");

    params.set("cql_filter", joinedFilters);

    try {
      const url = new URL(table.source.url);
      url.search = params.toString();

      const result = await fetch(url.toString());

      if (!result.ok) {
        if (result.status === 401 || result.status === 403) {
          throw new Error(getDataAccessErrorMessage(globalStore.user));
        }

        const error = `Er is een fout opgetreden bij het ophalen van de gegevens. Probeer het later opnieuw. HTTP Status: ${result.status}`;
        throw new Error(error);
      }

      const data = await result.json();
      const properties = data.features[0]?.properties || {};

      return properties;
    } catch (e) {
      errorMessage.value = (e as Error).message;
    }
  }

  return [];
};

const getRelatedTableData = async (table: IRelatedTable, item: any) => {
  if (table.source_type === SourceType.REST) {
    return await getRestData(table, item);
  }

  if (table.source_type === SourceType.WMTS || table.source_type === SourceType.OWS) {
    return await getOwsData(table, item);
  }

  return [];
};

const getRelatedTable = async (tableId: number) => {
  const response = await fetch(`/atlas/api/v1/tables/${tableId}/`);
  if (!response.ok) {
    throw new Error(
      response.status === 401 || response.status === 403
        ? getDataAccessErrorMessage(globalStore.user)
        : "Er is een fout opgetreden bij het ophalen van de gerelateerde tabel. Probeer het later opnieuw.",
    );
  }
  relatedTable.value = await response.json();
  relatedTables.value = relatedTable.value?.related_tables || [];
};

const handleSelectedRelatedTableAttributes = async () => {
  loading.value = true;
  errorMessage.value = null;
  feature.value = props.selectedRelatedTableAttributes.item;

  try {
    await getRelatedTable(props.selectedRelatedTableAttributes.relatedTableId);
    if (!relatedTable.value) throw new Error("Geen gerelateerde tabel gevonden");

    const relatedData = await getRelatedTableData(relatedTable.value, props.selectedRelatedTableAttributes.item);

    relatedTableData.value = {
      ...relatedData,
      x: props.position.marker ? props.position.marker[0].toFixed(3) : "",
      y: props.position.marker ? props.position.marker[1].toFixed(3) : "",
    };
  } catch (error) {
    errorMessage.value = (error as Error).message;
  } finally {
    loading.value = false;
  }
};

onMounted(handleSelectedRelatedTableAttributes);
</script>

<style scoped>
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
</style>
