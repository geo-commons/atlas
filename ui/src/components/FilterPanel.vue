<template>
  <PanelDisplay title="Verfijn resultaten" :loading="loading" :badge="count" @hide-panel="emit('hide-panel')">
    <p v-if="!layer || !facets?.length" class="tw-mx-5 tw-my-[30px]">Er zijn nog geen filters geconfigureerd.</p>
    <p v-else-if="error" role="alert" class="tw-mx-5 tw-my-[30px]">{{ error }}</p>
    <div v-else>
      <ExpandButton
        v-for="(facet, index) in facets"
        :id="`filter-${mapId}-${index}`"
        :key="facet"
        :title="getTitle(facet)"
        is-open
      >
        <Listbox
          v-if="facetValues[facet]"
          class="!tw-border-0 !tw-rounded-none !tw-shadow-none"
          :pt="{
            list: '!tw-py-0',
            option: ({ context }) => ({ class: ['!tw-gap-1.5 !tw-py-1', { 'focused-option': context.focused }] }),
            optionBlankIcon:
              'tw-rounded-[var(--radius-small)] tw-border tw-border-solid tw-border-[var(--color-text-grey)]',
            optionCheckIcon:
              '!tw-m-0 tw-rounded-[var(--radius-small)] tw-bg-[var(--color-primary)] tw-p-0.5 !tw-text-white',
          }"
          scroll-height="none"
          selection-message="Aantal geselecteerde waarden: {0}"
          empty-selection-message="Geen waarden geselecteerd"
          multiple
          checkmark
          :focus-on-hover="false"
          :aria-label="getTitle(facet)"
          :options="facetValues[facet]"
          :model-value="getSelection(facet)"
          empty-message="Geen waarden beschikbaar."
          @update:model-value="updateFilter(facet, $event)"
        />
      </ExpandButton>
    </div>
  </PanelDisplay>
</template>

<script setup lang="ts">
import { computed, onWatcherCleanup, ref, shallowRef, watch } from "vue";
import { useMapStore } from "@/stores/map_store";
import type { ILayer } from "@/types/layer";
import type { IUser } from "@/types/user";
import { EPanelFilterOperator } from "@/types/mapStore";
import { getFetchParameters } from "@/utils/auth";
import { getFacetOptions, getFacetSelection } from "@/utils/filter-facets";
import { formatRawString } from "@/utils/string-helpers";
import ExpandButton from "./ExpandButton.vue";
import PanelDisplay from "./PanelDisplay.vue";

const props = defineProps<{ mapId: string; facets?: string[]; layer?: ILayer | null; user?: IUser }>();
const emit = defineEmits<{ "hide-panel": [] }>();
const store = useMapStore(props.mapId);
const facetValues = shallowRef<Record<string, string[]>>({});
const loading = ref(false);
const error = ref("");
const count = computed(() =>
  props.layer && props.facets ? store.getActiveSelectedItemCountPerFilterForLayer(props.layer.id, props.facets) : 0,
);

/** Use the configured field label or a readable version of the field name. */
const getTitle = (facet: string) => props.layer?.friendly_fields?.[facet] || formatRawString(facet);

/** Read the selected values for this facet from the active layer filters. */
const getSelection = (facet: string) =>
  props.layer ? getFacetSelection(store.getFiltersForLayer(props.layer.id)[facet]) : [];

/** Update one facet without changing the other filters on the layer. */
const updateFilter = (facet: string, values: string[]) => {
  if (!props.layer) return;
  const filters = { ...store.getFiltersForLayer(props.layer.id) };
  if (values.length) filters[facet] = { operator: EPanelFilterOperator.Equals, values };
  else delete filters[facet];
  store.updateFiltersForLayer(props.layer.id, filters);
};

/** Load the available facet values independently of the current selection. */
const fetchFacetValues = async () => {
  const { layer, facets } = props;
  facetValues.value = {};
  error.value = "";
  if (!layer || !facets?.length) {
    loading.value = false;
    return;
  }

  const controller = new AbortController();
  onWatcherCleanup(() => controller.abort());

  loading.value = true;
  try {
    const params = new URLSearchParams([
      ["service", "WFS"],
      ["version", "1.0.0"],
      ["request", "GetFeature"],
      ["typename", layer.name],
      ["outputFormat", "application/json"],
    ]);

    const url = new URL(layer.url);
    url.search = params.toString();
    const response = await fetch(url, { ...getFetchParameters(layer, props.user), signal: controller.signal });
    if (!response.ok) throw new Error(response.statusText);
    const data = await response.json();
    if (controller.signal.aborted) return;

    facetValues.value = Object.fromEntries(facets.map((facet) => [facet, getFacetOptions(data.features, facet)]));
  } catch (reason) {
    if (controller.signal.aborted) return;
    console.error(reason);
    error.value = "De filters konden niet worden geladen.";
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
};

watch([() => props.layer?.id, () => props.layer?.url, () => props.layer?.name, () => props.facets], fetchFacetValues, {
  immediate: true,
  deep: true,
});
</script>
