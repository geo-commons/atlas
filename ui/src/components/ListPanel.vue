<template>
  <PanelDisplay
    ref="panelDisplay"
    class="min-[1025px]:tw-w-[var(--width-detail)]"
    :title="layer?.title || 'Lijstweergave'"
    :loading="loading"
    @hide-panel="emit('hide-panel')"
  >
    <p v-if="!layer" class="tw-mx-5 tw-my-[30px]">De lijstweergave is nog niet geconfigureerd.</p>
    <p v-else-if="error" role="alert" class="tw-mx-5 tw-my-[30px]">{{ error }}</p>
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
      <span class="tw-sr-only" role="status" aria-live="polite">{{ searchStatusMessage }}</span>
      <ul
        v-if="visibleOptions.length"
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
            :aria-label="`Toon op de kaart: ${option.label}`"
            :aria-current="selectedId === option.feature.id"
            @click="showFeatureOnMap(option.feature)"
          ></button>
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
        </li>
      </ul>
      <p v-else class="tw-m-0 tw-px-4 tw-py-3" role="status">Geen resultaten gevonden.</p>
      <div v-if="showClearFiltersAction" class="tw-px-4 tw-pb-4">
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
import { computed, type DirectiveBinding, onWatcherCleanup, ref, shallowRef, useTemplateRef, watch } from "vue";
import { within } from "ol/format/filter";
import type Geometry from "ol/geom/Geometry";
import type { ILayer } from "@/types/layer";
import type { IUser } from "@/types/user";
import { useMapStore } from "@/stores/map_store";
import { getFetchParameters } from "@/utils/auth";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { getWfsTimeFilter } from "@/utils/wms-time";
import { markdownToPlainText } from "@/utils/markdown-plain-text";
import { renderHtmlTemplate } from "@/utils/template-renderer";
import MarkdownTemplate from "./MarkdownTemplate.vue";
import PanelDisplay from "./PanelDisplay.vue";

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
const panelDisplay = useTemplateRef("panelDisplay");
const results = useTemplateRef("results");
const searchField = useTemplateRef("searchField");
const features = shallowRef<IListFeature[]>([]);
const selectedId = ref<string | number | null>(null);
const activeIndex = ref(0);
const loading = ref(false);
const error = ref("");
const filterQuery = ref("");

const getLabel = (feature: IListFeature) => {
  try {
    return (
      [props.titleTemplate, props.shortDescriptionTemplate]
        .map((template) => markdownToPlainText(renderHtmlTemplate(template, feature.properties)))
        .join(" ")
        .trim() || String(feature.id)
    );
  } catch {
    return String(feature.id);
  }
};

const options = computed(() => features.value.map((feature) => ({ feature, label: getLabel(feature) })));
const visibleOptions = computed(() => {
  const query = filterQuery.value.trim().toLocaleLowerCase();
  if (!query) return options.value;
  return options.value.filter((option) => option.label.toLocaleLowerCase().includes(query));
});
const hasActiveLayerFilters = computed(() =>
  props.layer ? store.getActiveFilterCountForLayer(props.layer.id) > 0 : false,
);
const searchStatusMessage = computed(() =>
  filterQuery.value ? `Aantal resultaten: ${visibleOptions.value.length}` : "",
);
const showClearFiltersAction = computed(() => options.value.length === 0 && hasActiveLayerFilters.value);

watch(visibleOptions, () => {
  activeIndex.value = 0;
});

// Markdown renders its own links. Only the active result's links belong in the tab order.
const vLinkTabindex = (row: HTMLLIElement, { value }: DirectiveBinding<boolean>) => {
  row.querySelectorAll("a[href]").forEach((link) => {
    link.setAttribute("tabindex", value ? "0" : "-1");
  });
};

const focusResult = (index: number) => {
  results.value?.children[index]?.querySelector("button")?.focus();
};

const showFeatureOnMap = (feature: IListFeature) => {
  if (!props.layer) return;
  selectedId.value = feature.id;
  emit("show-feature-on-map", feature, props.layer);
};

const clearSearch = () => {
  filterQuery.value = "";
  searchField.value?.$el.focus();
};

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

const fetchFeatures = async () => {
  const layer = props.layer;
  features.value = [];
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
      ["count", "5000"],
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
    if (!controller.signal.aborted) features.value = data.features ?? [];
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
