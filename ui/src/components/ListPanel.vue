<template>
  <PanelDisplay
    ref="panelDisplay"
    class="min-[1025px]:tw-w-[var(--width-detail)]"
    :title="layer?.title || 'Lijstweergave'"
    @hide-panel="emit('hide-panel')"
  >
    <p v-if="!layer" class="tw-mx-5 tw-my-[30px]">De lijstweergave is nog niet geconfigureerd.</p>
    <div v-else class="tw-flex tw-h-full tw-flex-col tw-text-[var(--prime-text-color)]">
      <div class="tw-relative tw-m-[var(--prime-list-header-padding)] tw-shrink-0">
        <IconField>
          <InputText
            ref="searchField"
            v-model="filterQuery"
            class="focus-visible:!tw-outline focus-visible:!tw-outline-2 focus-visible:!tw-outline-[var(--color-primary)] focus-visible:!tw-outline-offset-[-2px]"
            fluid
            type="text"
            placeholder="Zoek in lijst"
            role="searchbox"
            autocomplete="off"
            aria-label="Zoek in lijst"
            @keydown.down.prevent="focusResult(0)"
          />
          <InputIcon>
            <i v-if="!filterQuery" class="pi pi-search" aria-hidden="true"></i>
          </InputIcon>
        </IconField>
        <button
          v-if="filterQuery"
          v-tippy="{ placement: 'bottom', theme: 'primary' }"
          type="button"
          class="tw-absolute tw-right-1 tw-top-1/2 tw-flex tw-size-8 tw--translate-y-1/2 tw-items-center tw-justify-center tw-rounded-[var(--radius-normal)] tw-bg-transparent"
          content="Wis zoekopdracht"
          aria-label="Wis zoekopdracht"
          @mousedown.prevent
          @click="clearSearch"
        >
          <i class="pi pi-times-circle" aria-hidden="true"></i>
        </button>
      </div>
      <p role="status" class="tw-my-1 tw-px-4 tw-text-[length:var(--font-size-small)]">
        {{ loading || error ? "" : searchStatusMessage }}
      </p>
      <span :id="actionId" hidden>Toon op de kaart:</span>
      <Spinner v-if="loading" class="!tw-min-h-0 tw-flex-1" size="medium" />
      <p v-else-if="error" role="alert" class="tw-mx-5 tw-my-[30px]">{{ error }}</p>
      <ul
        v-else-if="visibleOptions.length"
        ref="results"
        :aria-label="layer.title"
        aria-description="Gebruik de pijltjestoetsen om door de resultaten te gaan en Tab om naar een link te gaan."
        class="tw-flex tw-flex-col tw-overflow-y-auto tw-overscroll-y-contain"
      >
        <li
          v-for="(option, index) in visibleOptions"
          :key="option.feature.id"
          v-link-tabindex="index === activeIndex"
          :class="[
            'tw-relative tw-shrink-0 tw-px-4 tw-py-2',
            'tw-border-0 tw-border-b tw-border-solid tw-border-[var(--color-grey-20)] last:tw-border-b-0',
            'tw-transition-colors tw-duration-[var(--prime-transition-duration)] tw-ease-[ease] [&_a]:tw-relative',
            'hover:tw-bg-[var(--color-hover)] hover:tw-text-[var(--prime-list-option-focus-color)]',
            'focus-within:tw-bg-[var(--color-hover)] focus-within:tw-text-[var(--prime-list-option-focus-color)]',
            selectedId === option.feature.id
              ? 'tw-bg-[var(--color-hover)] tw-text-[var(--prime-list-option-focus-color)]'
              : 'tw-text-[var(--prime-list-option-color)]',
          ]"
          @focusin="activeIndex = index"
          @keydown.up.prevent="focusResult(index - 1)"
          @keydown.down.prevent="focusResult(index + 1)"
          @keydown.home.prevent="focusResult(0)"
          @keydown.end.prevent="focusResult(visibleOptions.length - 1)"
        >
          <button
            type="button"
            class="tw-absolute tw-inset-0 tw-bg-transparent"
            :tabindex="index === activeIndex ? 0 : -1"
            :aria-labelledby="`${actionId} ${actionId}-result-${index}`"
            :aria-current="selectedId === option.feature.id"
            @click="showFeatureOnMap(option.feature)"
          ></button>
          <div :id="`${actionId}-result-${index}`">
            <span v-if="!option.searchText" class="tw-sr-only">{{ option.feature.id }}</span>
            <MarkdownTemplate
              class="tw-font-[var(--font-weight-bold)]"
              :source="titleTemplate"
              :data="option.feature.properties"
            />
            <MarkdownTemplate
              class="tw-mt-1 tw-text-[length:var(--font-size-small)]"
              :source="shortDescriptionTemplate"
              :data="option.feature.properties"
            />
          </div>
        </li>
      </ul>
      <div v-if="!loading && !error && showClearFiltersAction" class="tw-px-4 tw-pb-4">
        <Button
          type="button"
          label="Verwijder filters"
          outlined
          severity="secondary"
          class="!tw-text-sm !tw-font-medium"
          @click="clearFilters"
        />
      </div>
    </div>
  </PanelDisplay>
</template>

<script setup lang="ts">
import { computed, type DirectiveBinding, onWatcherCleanup, ref, shallowRef, useId, useTemplateRef, watch } from "vue";
import { within } from "ol/format/filter";
import type Geometry from "ol/geom/Geometry";
import type { ILayer } from "@/types/layer";
import type { IUser } from "@/types/user";
import { useMapStore } from "@/stores/map_store";
import { getFetchParameters } from "@/utils/auth";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { getWfsTimeFilter } from "@/utils/wms-time";
import { renderTemplate } from "@/utils/template-renderer";
import MarkdownTemplate from "./MarkdownTemplate.vue";
import PanelDisplay from "./PanelDisplay.vue";
import Spinner from "./Spinner.vue";

const FEATURE_LIMIT = 5000;

interface IListFeature {
  id: string | number;
  properties: Record<string, unknown>;
}

const props = defineProps<{
  layer?: ILayer | null;
  titleTemplate?: string;
  shortDescriptionTemplate?: string;
  mapId: string;
  selectedArea?: Geometry | null;
  user?: IUser;
}>();
const emit = defineEmits<{
  "hide-panel": [];
  "show-feature-on-map": [feature: IListFeature, layer: ILayer];
}>();
const store = useMapStore(props.mapId);
const actionId = useId();
const panelDisplay = useTemplateRef("panelDisplay");
const results = useTemplateRef("results");
const searchField = useTemplateRef("searchField");
const features = shallowRef<IListFeature[]>([]);
const numberMatched = ref<number | null>(null);
const selectedId = ref<string | number | null>(null);
const activeIndex = ref(0);
const loading = ref(false);
const error = ref("");
const filterQuery = ref("");

/** Render the list templates once per feature for case-insensitive searches. */
const getSearchText = (feature: IListFeature) => {
  try {
    const title = renderTemplate(props.titleTemplate, feature.properties);
    const description = renderTemplate(props.shortDescriptionTemplate, feature.properties);
    return `${title} ${description}`.trim().toLocaleLowerCase();
  } catch {
    return "";
  }
};

const options = computed(() => features.value.map((feature) => ({ feature, searchText: getSearchText(feature) })));
const visibleOptions = computed(() => {
  const query = filterQuery.value.trim().toLocaleLowerCase();
  if (!query) return options.value;
  const words = query.split(/\s+/);
  return options.value.filter((option) => words.every((word) => option.searchText.includes(word)));
});
const hasActiveLayerFilters = computed(() =>
  props.layer ? store.getActiveFilterCountForLayer(props.layer.id) > 0 : false,
);
const searchStatusMessage = computed(() => {
  const count = visibleOptions.value.length;
  const loaded = features.value.length;
  const results = count === 1 ? "1 resultaat" : `${count} resultaten`;
  if (numberMatched.value !== null && numberMatched.value > loaded) {
    const range = `de eerste ${loaded} van ${numberMatched.value} resultaten`;
    return filterQuery.value.trim() ? `${results} binnen ${range}.` : `Je ziet en doorzoekt ${range}.`;
  }
  if (numberMatched.value === null && loaded === FEATURE_LIMIT) {
    return `${results}. Je doorzoekt maximaal ${FEATURE_LIMIT} resultaten.`;
  }
  return count ? results : "Geen resultaten gevonden.";
});
const showClearFiltersAction = computed(() => options.value.length === 0 && hasActiveLayerFilters.value);

watch(visibleOptions, () => {
  activeIndex.value = 0;
});

/** Keep only the active result's Markdown links in the tab order. */
const vLinkTabindex = (row: HTMLLIElement, { value }: DirectiveBinding<boolean>) => {
  row.querySelectorAll("a[href]").forEach((link) => {
    link.setAttribute("tabindex", value ? "0" : "-1");
  });
};

/** Focus a result by index, leaving focus in place at either end of the list. */
const focusResult = (index: number) => {
  results.value?.children[index]?.querySelector("button")?.focus();
};

/** Select a result and ask the map to display the corresponding feature. */
const showFeatureOnMap = (feature: IListFeature) => {
  if (!props.layer) return;
  selectedId.value = feature.id;
  emit("show-feature-on-map", feature, props.layer);
};

/** Clear the local search and return focus to the input. */
const clearSearch = () => {
  filterQuery.value = "";
  searchField.value?.$el.focus();
};

/** Move focus before resetting filters removes the reset button. */
const clearFilters = () => {
  if (!props.layer) return;
  panelDisplay.value?.focusCloseButton();
  store.resetFiltersForLayer(props.layer.id);
};

const layerFilter = computed(() => {
  const layer = props.layer;
  if (!layer) return null;

  const additionalFilters = [];
  if (props.selectedArea) {
    additionalFilters.push(within("geom", props.selectedArea, "EPSG:28992"));
  }

  const timeFilter = getWfsTimeFilter(store, layer);
  if (timeFilter) additionalFilters.push(timeFilter);

  return getLayerFilter(store.layerFilters, layer.id, undefined, additionalFilters);
});

/** Load results for the current layer and filters, cancelling superseded requests. */
const fetchFeatures = async () => {
  const layer = props.layer;
  features.value = [];
  numberMatched.value = null;
  selectedId.value = null;
  error.value = "";
  if (!layer) {
    loading.value = false;
    filterQuery.value = "";
    return;
  }

  const controller = new AbortController();
  onWatcherCleanup(() => controller.abort());

  loading.value = true;
  try {
    const params = new URLSearchParams([
      ["service", "WFS"],
      ["version", "2.0.0"],
      ["request", "GetFeature"],
      ["typeNames", layer.name],
      ["outputFormat", "application/json"],
      ["count", String(FEATURE_LIMIT)],
    ]);

    if (layerFilter.value) {
      if (encodeURIComponent(layerFilter.value).length > 32000) {
        error.value = "Het geselecteerde gebied is te complex om als filter te gebruiken.";
        return;
      }
      params.set("FILTER", layerFilter.value);
    }

    const url = new URL(layer.url);
    url.search = params.toString();
    const response = await fetch(url, { ...getFetchParameters(layer, props.user), signal: controller.signal });
    if (!response.ok) throw new Error(response.statusText);
    const data = await response.json();
    if (controller.signal.aborted) return;

    features.value = data.features ?? [];
    numberMatched.value =
      [data.numberMatched, data.totalFeatures]
        .map(Number)
        .find((total) => Number.isInteger(total) && total >= features.value.length) ?? null;
  } catch (reason) {
    if (controller.signal.aborted) return;
    console.error(reason);
    error.value = "De lijst kon niet worden geladen.";
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
};

watch([() => props.layer?.id, () => props.layer?.url, () => props.layer?.name, layerFilter], fetchFeatures, {
  immediate: true,
});
</script>
