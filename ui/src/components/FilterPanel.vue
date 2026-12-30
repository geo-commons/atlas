<template>
  <PanelDisplay title="Verfijn resultaten" :loading="loading" :badge="count" @hide-panel="emit('hidePanel')">
    <p v-if="!layer || !facets?.length" class="tw-mx-5 tw-my-[30px]">Er zijn nog geen filters geconfigureerd.</p>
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
            option: 'tw-gap-2',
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
import { computed, ref, shallowRef, watch } from "vue";
import { useMapStore } from "@/stores/map_store";
import type { ILayer } from "@/types/layer";
import type { IUser } from "@/types/user";
import { EPanelFilterOperator } from "@/types/mapStore";
import { getFetchParameters } from "@/utils/auth";
import { formatRawString } from "@/utils/string-helpers";
import ExpandButton from "./ExpandButton.vue";
import PanelDisplay from "./PanelDisplay.vue";

const props = defineProps<{ mapId: string; facets?: string[]; layer?: ILayer | null; user?: IUser }>();
const emit = defineEmits<{ hidePanel: [] }>();
const store = useMapStore(props.mapId);
const facetValues = shallowRef<Record<string, string[]>>({});
const loading = ref(false);
const count = computed(() =>
  props.layer && props.facets ? store.getActiveSelectedItemCountPerFilterForLayer(props.layer.id, props.facets) : 0,
);
const getTitle = (facet: string) => props.layer?.friendly_fields?.[facet] || formatRawString(facet);
const getSelection = (facet: string) => {
  const filter = props.layer && store.getFiltersForLayer(props.layer.id)[facet];
  return filter?.operator === EPanelFilterOperator.Equals ? filter.values.map(String) : [];
};
const updateFilter = (facet: string, values: string[]) => {
  if (!props.layer) return;
  const filters = { ...store.getFiltersForLayer(props.layer.id) };
  if (values.length) filters[facet] = { operator: EPanelFilterOperator.Equals, values };
  else delete filters[facet];
  store.updateFiltersForLayer(props.layer.id, filters);
};

const fetchFacetValues = async () => {
  if (!props.layer || !props.facets?.length) return;

  loading.value = true;

  const params = new URLSearchParams([
    ["service", "WFS"],
    ["version", "1.0.0"],
    ["request", "GetFeature"],
    ["typename", props.layer.name],
    ["outputFormat", "application/json"],
  ]);

  const newFacetValues: Record<string, string[]> = {};

  try {
    const url = new URL(props.layer.url);
    url.search = params.toString();

    const result = await fetch(url.toString(), getFetchParameters(props.layer, props.user));
    if (!result.ok) throw new Error(result.statusText);
    const data = await result.json();

    props.facets.forEach((facet) => {
      newFacetValues[facet] = [];
    });

    data.features.forEach((feature: { properties: Record<string, unknown> }) => {
      props.facets?.forEach((facet) => {
        const rawValue = feature.properties[facet];
        if (rawValue == null || rawValue === "") {
          return;
        }

        const value = String(rawValue);
        if (!newFacetValues[facet].includes(value) && newFacetValues[facet].length < 100) {
          newFacetValues[facet].push(value);
        }
      });
    });

    props.facets.forEach((facet) => {
      newFacetValues[facet].sort();
    });
  } catch (e) {
    console.error(e);
  }

  facetValues.value = newFacetValues;
  loading.value = false;
};

watch(() => props.facets, fetchFacetValues, { deep: true, immediate: true });
</script>
