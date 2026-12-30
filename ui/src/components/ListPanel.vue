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
    <!-- Let Tab follow the visible order: search field, clear button, then results. -->
    <Listbox
      v-else
      ref="listbox"
      class="!tw-flex tw-h-full tw-flex-col !tw-border-0 !tw-rounded-none !tw-shadow-none"
      :pt="{
        hiddenFirstFocusableEl: 'tw-hidden',
        hiddenLastFocusableEl: 'tw-hidden',
        list: { tabindex: 0 },
        option: ({ context }) => ({ class: { 'focused-option': context.focused } }),
        listContainer: 'tw-overscroll-y-contain',
      }"
      :model-value="selectedOption"
      :options="visibleOptions"
      data-key="feature.id"
      empty-message="Geen resultaten gevonden."
      selection-message="Resultaat geselecteerd"
      empty-selection-message="Geen resultaat geselecteerd"
      option-label="label"
      :aria-label="layer.title"
      :focus-on-hover="false"
      scroll-height="none"
      @update:model-value="showFeatureOnMap"
    >
      <template #header>
        <div class="tw-relative">
          <IconField>
            <InputText
              ref="searchField"
              v-model="filterQuery"
              fluid
              type="text"
              placeholder="Zoek in lijst"
              role="searchbox"
              autocomplete="off"
              aria-label="Zoek in lijst"
              @keydown="onSearchKeyDown"
            />
            <InputIcon>
              <i v-if="!filterQuery" class="pi pi-search" aria-hidden="true"></i>
            </InputIcon>
          </IconField>
          <button
            v-if="filterQuery"
            v-tippy="{ placement: 'bottom', theme: 'primary' }"
            type="button"
            class="tw-absolute tw-right-3 tw-top-1/2 tw-flex tw--translate-y-1/2 tw-cursor-pointer tw-border-0 tw-bg-transparent tw-p-0"
            content="Wis zoekopdracht"
            aria-label="Wis zoekopdracht"
            @mousedown.prevent
            @click="clearSearch"
          >
            <i class="pi pi-times-circle" aria-hidden="true"></i>
          </button>
        </div>
        <span class="tw-sr-only" role="status" aria-live="polite">{{ searchStatusMessage }}</span>
      </template>
      <template #option="{ option }">
        <div @keydown.enter.stop @click="onOptionClick">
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
      </template>
      <template #footer>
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
      </template>
    </Listbox>
  </PanelDisplay>
</template>

<script setup lang="ts">
import { computed, onWatcherCleanup, ref, shallowRef, useTemplateRef, watch } from "vue";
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

interface IListOption {
  feature: IListFeature;
  label: string;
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
const listbox = useTemplateRef("listbox");
const searchField = useTemplateRef("searchField");
const features = shallowRef<IListFeature[]>([]);
const selectedOption = shallowRef<IListOption | null>(null);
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

const onOptionClick = (event: MouseEvent) => {
  if (event.target instanceof Element && event.target.closest("a[href]")) {
    event.stopPropagation();
  }
};

const showFeatureOnMap = (value: IListOption | null) => {
  // Listbox emits null when the user activates the selected result again.
  const option = value ?? selectedOption.value;
  if (!option || !props.layer) return;
  // A fresh reference also restores the selection inside Listbox after a second activation.
  selectedOption.value = { ...option };
  emit("show-feature-on-map", option.feature, props.layer);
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

const onSearchKeyDown = (event: KeyboardEvent) => {
  if (event.key !== "ArrowDown") return;
  event.preventDefault();
  const root: HTMLElement | undefined = listbox.value?.$el;
  root?.querySelector<HTMLElement>('[role="listbox"]')?.focus();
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
  selectedOption.value = null;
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
