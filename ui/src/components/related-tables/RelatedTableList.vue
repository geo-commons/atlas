<template>
  <RelatedTableAccordionPanel :value="value" :title="relatedTableTitle" :result-count="totalItems">
    <RelatedDataOverlay
      v-model:visible="overlayVisible"
      :title="relatedTableTitle"
      :expandable="!insideOverlay && relatedTableData.length > 0"
      :path="history.map((entry, index) => (index === 0 ? entry.selection.label : entry.selection.title))"
      @navigate="overlayVisible ? returnToDepth($event) : history.splice(0)"
    >
      <template #details>
        <RelatedTableDetails
          v-for="(step, index) in history"
          v-show="index === history.length - 1"
          :key="index"
          inside-overlay
          :selected-related-table-attributes="step.selection"
          :position="position"
          @select-related-table-object="openDetails"
        />
      </template>
      <RelatedTableScroll v-if="relatedTableData.length" ref="scroll" :title="relatedTableTitle" :loading="loading">
        <DataTable
          :value="relatedTableData"
          size="small"
          class="tw-w-full !tw-text-black"
          removable-sort
          :pt="{
            tableContainer: { style: { overflow: 'visible' } },
            bodyRow: 'hover:!tw-bg-[var(--color-grey-40)]',
            column: {
              columnTitle: '!tw-font-normal !tw-text-[var(--color-text-grey)]',
            },
          }"
        >
          <Column v-if="!relatedTable.disable_detail_view" header="" style="width: 3rem">
            <template #body="{ data }">
              <Button
                v-tippy
                content="Bekijk details"
                icon="pi pi-arrow-right"
                text
                rounded
                size="small"
                aria-label="Bekijk details"
                @click="onSelectRelatedData(data, $event)"
              />
            </template>
          </Column>

          <Column
            v-for="col in tableHeaders"
            :key="col"
            :field="col"
            :header="formatFriendlyFieldLabel(col, relatedTable.friendly_fields)"
            sortable
          >
            <template #body="{ data }">
              <RichValue :data-key="col" :data-value="fetchDot(col, data)" :position="position ? 'left' : 'right'" />
            </template>
          </Column>

          <Column
            v-for="property in Object.keys(templateFields)"
            :key="property"
            :field="property"
            :header="formatRawString(property)"
          >
            <template #body="{ data }">
              <MarkdownTemplate :source="templateFields[property]" :data="data" />
            </template>
          </Column>
        </DataTable>
      </RelatedTableScroll>
      <div v-else-if="loading" class="tw-flex tw-justify-center tw-items-center tw-mt-2 tw-mb-2">
        <ProgressSpinner stroke-width="2" style="width: 48px; height: 48px" />
      </div>
      <div v-else-if="errorMessage" class="tw-my-2">
        <Message severity="error">{{ errorMessage }}</Message>
      </div>
      <div v-else class="tw-my-2">
        <Message severity="secondary">Geen resultaten gevonden</Message>
      </div>
      <div
        v-if="showPaginator && totalItems"
        :aria-label="`Paginering ${relatedTableTitle}`"
        role="group"
        class="table-pagination [container-type:inline-size] tw-flex tw-shrink-0 tw-flex-wrap tw-items-center tw-justify-between tw-gap-2 min-[1025px]:tw-gap-x-4 min-[1025px]:tw-px-3 tw-py-2 tw-border-0 tw-border-t tw-border-solid tw-border-[var(--color-grey-60)] tw-bg-[var(--color-white)] tw-text-[var(--color-text-grey)] tw-text-[length:var(--font-size-small)]"
      >
        <span class="tw-whitespace-nowrap">
          {{ resultRange }} van {{ totalItems
          }}<span class="[@container_(max-width:600px)]:tw-sr-only"> resultaten</span>
        </span>
        <div class="tw-flex tw-items-center tw-gap-2 tw-ml-auto">
          <span class="tw-whitespace-nowrap [@container_(max-width:600px)]:tw-hidden">Rijen per pagina:</span>
          <Paginator
            template="RowsPerPageDropdown CurrentPageReport PrevPageLink NextPageLink"
            :rows="pageState.rows"
            :total-records="totalItems"
            current-page-report-template="Pagina {currentPage} van {totalPages}"
            :first="pageState.first"
            :rows-per-page-options="[10, 20, 30, 50, 100]"
            :pt="{
              root: '!tw-p-0',
              content: '!tw-flex-nowrap [@container_(max-width:600px)]:!tw-gap-0',
              pcRowPerPageDropdown: {
                root: '[@container_(max-width:600px)]:!tw-w-16',
                label: { 'aria-label': 'Rijen per pagina', class: '[@container_(max-width:600px)]:!tw-px-1.5' },
                dropdown: '[@container_(max-width:600px)]:!tw-w-6',
              },
              current: '!tw-ml-3 [@container_(max-width:600px)]:tw-sr-only',
            }"
            @page="handleTableUpdate"
          />
        </div>
      </div>
    </RelatedDataOverlay>
  </RelatedTableAccordionPanel>
</template>

<script setup lang="ts">
import { useRelatedTableHistory } from "@/composables/useRelatedTableHistory";
import { ICqlFilterEntry, IRelatedTable, IRelatedTableSelection, SourceType } from "@/types/related-table";
import { IPosition } from "@/types/map";
import { computed, ref, useTemplateRef, watch } from "vue";
import type { PageState } from "openvue/paginator";
import { renderCqlTemplate, renderJsonTemplate, renderTemplate } from "@/utils/template-renderer";
import RichValue from "@/components/RichValue.vue";
import fetchDot from "fetch-dot";
import { formatFriendlyFieldLabel, formatRawString } from "@/utils/string-helpers";
import { getRowLabel, pickTemplateValues } from "@/components/related-tables/utils";
import { getDataAccessErrorMessage } from "@/utils/auth";
import { useGlobalStore } from "@/stores";
import RelatedTableScroll from "./RelatedTableScroll.vue";
import RelatedTableDetails from "./RelatedTableDetails.vue";
import RelatedTableAccordionPanel from "./RelatedTableAccordionPanel.vue";
import RelatedDataOverlay from "./RelatedDataOverlay.vue";

const { tableFeature, fieldMapping, searchValues, relatedTable, relatedTableTitle, position } = defineProps<{
  value?: number;
  insideOverlay?: boolean;
  tableFeature?: Record<string, unknown>;
  fieldMapping?: Record<string, string>;
  searchValues?: Record<string, string>;
  relatedTable: IRelatedTable;
  relatedTableTitle: string;
  position?: IPosition;
}>();

const globalStore = useGlobalStore();

const emit = defineEmits<{
  (e: "select-related-table-object", type: IRelatedTableSelection, button: HTMLElement): void;
}>();

interface ITableResult {
  items: Record<string, string>[];
  total: number;
}

const tableScroll = useTemplateRef("scroll");
const relatedTableData = ref<Record<string, string>[]>([]);
const loading = ref<boolean>(false);
const pageState = ref({
  page: 0,
  first: 0,
  rows: 10,
});
const totalItems = ref<number | null>(null);
const errorMessage = ref<string | null>(null);
let latestRequestId = 0;

const fieldMappingValues = computed<Record<string, string>>(() => {
  if (searchValues) return searchValues;

  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(fieldMapping ?? {})) {
    values[value] = fetchDot(key, tableFeature?.properties ?? tableFeature ?? {}) as string;
  }
  if (position) {
    values.x = position.marker?.[0].toFixed(3) ?? "";
    values.y = position.marker?.[1].toFixed(3) ?? "";
  }
  return values;
});

const resultRange = computed(() => {
  const first = pageState.value.first + 1;
  const last = Math.min(pageState.value.first + relatedTableData.value.length, totalItems.value ?? 0);
  return `${first}–${last}`;
});

const showPaginator = computed(
  () =>
    relatedTable.source_type !== SourceType.REST ||
    !!(relatedTable.page_param && relatedTable.items_per_page_param && relatedTable.total_items_page_property),
);

const tableHeaders = computed(() => {
  if (relatedTable.list_display_properties && relatedTable.list_display_properties.length > 0) {
    return relatedTable.list_display_properties;
  }

  const firstItem = relatedTableData.value[0];
  return firstItem ? Object.keys(firstItem) : [];
});

const templateFields = computed(() => relatedTable.list_template_fields ?? {});

const getRestData = async (table: IRelatedTable): Promise<ITableResult> => {
  const fullUrl = `${table.source.url}${table.list_endpoint}`;
  const values = fieldMappingValues.value;
  const renderedUrl = renderTemplate(fullUrl, values);
  const url = new URL(renderedUrl);

  // If pagination is enabled, add pagination parameters to the request URL
  if (table.page_param && table.items_per_page_param && table.total_items_page_property) {
    url.searchParams.set(table.page_param, (pageState.value.page + table.start_page_index).toString());
    url.searchParams.set(table.items_per_page_param, pageState.value.rows.toString());
  }

  const response = await fetch(url.toString(), {
    method: table.method,
    body: table.method === "POST" ? renderJsonTemplate(table.request_body, values) : null,
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(getDataAccessErrorMessage(globalStore.user));
    }

    if (response.status === 404) return { items: [], total: 0 };

    let error = `Er is een onbekende fout opgetreden bij het ophalen van de gegevens. Probeer het later opnieuw. HTTP Status: ${response.status}`;

    try {
      const errorResponse = await response.json();

      if (table.list_error_property) {
        const message = fetchDot(table.list_error_property, errorResponse);
        if (typeof message === "string") error = message;
      }
    } catch {
      // Response body was not JSON, ignore and use default message
    }

    throw new Error(error);
  }

  const data = await response.json();

  const result = table.list_property ? fetchDot(table.list_property, data) : data;

  // Ensure the result is always an array for easier handling in the template
  const arrayResult = Array.isArray(result) ? result : result != null ? [result] : [];

  const templateUsedValues = pickTemplateValues(fullUrl, values);

  const items = arrayResult.map((item) => ({
    ...templateUsedValues,
    ...item,
  }));

  const total = table.total_items_page_property
    ? Number(fetchDot(table.total_items_page_property, data))
    : items.length;
  return { items, total: Number.isFinite(total) ? total : items.length };
};

const getOwsData = async (table: IRelatedTable): Promise<ITableResult> => {
  if (!table.list_cql_filters.length) return { items: [], total: 0 };

  const params = new URLSearchParams([
    ["service", "WFS"],
    ["version", "1.0.0"],
    ["request", "GetFeature"],
    ["typename", table.layer_name],
    ["outputFormat", "application/json"],
    ["maxFeatures", pageState.value.rows.toString()],
    ["startIndex", (pageState.value.rows * pageState.value.page).toString()],
  ]);

  const replacedFilters: string[] = [];
  table.list_cql_filters.forEach((filterObject: ICqlFilterEntry) => {
    if (fieldMappingValues.value[filterObject.key]) {
      const replaceValue = renderCqlTemplate(filterObject.cql_filter, fieldMappingValues.value);
      replacedFilters.push(replaceValue);
    }
  });

  const joinedFilters = replacedFilters.join(" AND ");

  params.set("cql_filter", joinedFilters);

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

  const items = data.features.map((feature: { properties: Record<string, string> }) => feature.properties);
  return { items, total: data.numberMatched ?? items.length };
};

const handleTableUpdate = async (page?: PageState) => {
  pageState.value = page ?? { page: 0, first: 0, rows: pageState.value.rows };
  const requestId = ++latestRequestId;
  loading.value = true;
  errorMessage.value = null;

  try {
    const result =
      relatedTable.source_type === SourceType.REST ? await getRestData(relatedTable) : await getOwsData(relatedTable);
    if (requestId !== latestRequestId) return;

    relatedTableData.value = result.items;
    totalItems.value = result.total;
    tableScroll.value?.scrollTo(page ? { top: 0 } : { top: 0, left: 0 });
  } catch (error) {
    if (requestId !== latestRequestId) return;

    errorMessage.value = (error as Error).message;
    relatedTableData.value = [];
    totalItems.value = null;
  } finally {
    if (requestId === latestRequestId) loading.value = false;
  }
};

watch([() => relatedTable, () => searchValues], () => handleTableUpdate(), { immediate: true, deep: true });

const overlayVisible = ref(false);
const { history, openDetails, returnToDepth } = useRelatedTableHistory();

const onSelectRelatedData = (item: Record<string, string>, event: MouseEvent) => {
  const labelFields = tableHeaders.value.filter((field) => !searchValues?.[field]);
  const label = getRowLabel(item, labelFields.length ? labelFields : tableHeaders.value, relatedTableTitle);
  const title = label === relatedTableTitle ? label : `${relatedTableTitle} – ${label}`;
  const selection = { relatedTableId: relatedTable.id, item, label, title };
  const button = event.currentTarget;
  if (!(button instanceof HTMLElement)) return;
  if (overlayVisible.value) openDetails(selection, button);
  else emit("select-related-table-object", selection, button);
};
</script>
