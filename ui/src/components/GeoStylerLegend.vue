<template>
  <ul v-if="!isLoading && entries.length" class="tw-flex tw-flex-col tw-gap-2">
    <li v-for="(entry, index) in entries" :key="index" class="tw-flex tw-items-start tw-gap-2">
      <Checkbox
        v-if="filterable && entry.filter"
        v-model="selectedFilters"
        :input-id="`${legendId}-${index}`"
        :value="entry.filter"
      />
      <component
        :is="filterable && entry.filter ? 'label' : 'span'"
        :for="filterable && entry.filter ? `${legendId}-${index}` : undefined"
        class="tw-flex tw-items-start tw-gap-2"
      >
        <img
          v-if="entry.previewUrl"
          :src="entry.previewUrl"
          alt=""
          class="tw-shrink-0"
          :width="LEGEND_SYMBOL_SIZE"
          :height="LEGEND_SYMBOL_SIZE"
        />
        <span>{{ entry.label }}</span>
      </component>
    </li>
  </ul>
  <span v-else-if="!isLoading">Geen legenda beschikbaar</span>
</template>

<script setup lang="ts">
import { computedAsync } from "@vueuse/core";
import { ref, useId } from "vue";
import type { LegendFilter } from "@/types/mapStore";
import { getGeoStylerLegend, type IGeoStylerLegendEntry, LEGEND_SYMBOL_SIZE } from "@/utils/geostyler-legend";

const props = defineProps<{ clientStyle?: object | null; filterable?: boolean }>();
const selectedFilters = defineModel<LegendFilter[]>({ required: true });
const legendId = useId();
const isLoading = ref(true);
const entries = computedAsync<IGeoStylerLegendEntry[]>(() => getGeoStylerLegend(props.clientStyle), [], {
  evaluating: isLoading,
  flush: "pre",
});
</script>
