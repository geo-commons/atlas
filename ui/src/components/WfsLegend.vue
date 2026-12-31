<template>
  <ul v-if="rows.length" class="tw-flex tw-flex-col tw-gap-2">
    <li v-for="(row, index) in rows" :key="index" class="tw-flex tw-items-start tw-gap-2">
      <Checkbox v-if="row.checkboxId" v-model="selectedFilters" :input-id="row.checkboxId" :value="row.filter" />
      <component :is="row.checkboxId ? 'label' : 'span'" :for="row.checkboxId" class="tw-flex tw-items-start tw-gap-2">
        <img
          v-for="symbol in row.symbols"
          :key="symbol.alt"
          :src="symbol.url"
          :alt="symbol.alt"
          class="tw-shrink-0"
          :width="LEGEND_SYMBOL_SIZE"
          :height="LEGEND_SYMBOL_SIZE"
        />
        <span>{{ row.label }}</span>
      </component>
    </li>
  </ul>
  <span v-else-if="!isLoading">Geen legenda beschikbaar</span>
</template>

<script setup lang="ts">
import { computedAsync } from "@vueuse/core";
import { computed, ref, useId } from "vue";
import { fetchWfsFeatureSchema } from "@/services/layer";
import type { ILayer } from "@/types/layer";
import type { LegendFilter } from "@/types/mapStore";
import type { IUser } from "@/types/user";
import {
  getDefaultWfsLegendSymbols,
  getGeoStylerLegend,
  LEGEND_SYMBOL_SIZE,
  type IWfsLegendEntry,
} from "@/utils/wfs-legend";
import { parseWfsGeometryTypes, type EWfsGeometryType } from "@/utils/wfs-describe-feature-type";
import { getWfsClientStyle } from "@/utils/wfs-style";

interface IWfsLegendLayer extends Pick<ILayer, "name" | "source" | "url"> {
  client_style?: unknown;
  is_filterable_in_legend?: boolean;
}

const props = defineProps<{ layer: IWfsLegendLayer; user?: IUser | null }>();
const selectedFilters = defineModel<LegendFilter[]>({ required: true });
const legendId = useId();
const isLoading = ref(true);
const clientStyle = computed(() => getWfsClientStyle(props.layer.client_style));
const defaultEntry: IWfsLegendEntry = { label: "Standaardstijl", filter: null, symbols: [] };

const entries = computedAsync<IWfsLegendEntry[]>(
  async () => {
    const style = clientStyle.value;
    if (style) return getGeoStylerLegend(style);

    const { layer, user } = props;
    const name = layer.name;
    let geometryTypes: EWfsGeometryType[] = [];
    try {
      geometryTypes = parseWfsGeometryTypes(name, await fetchWfsFeatureSchema(layer, user));
    } catch (error) {
      console.warn("Unable to determine the WFS legend geometry for", name, error);
    }

    return [{ ...defaultEntry, symbols: await getDefaultWfsLegendSymbols(geometryTypes) }];
  },
  [],
  { evaluating: isLoading, flush: "pre" },
);

const rows = computed(() => {
  if (isLoading.value && clientStyle.value) return [];

  const visibleEntries = isLoading.value ? [defaultEntry] : entries.value;
  return visibleEntries.map((entry, index) => ({
    ...entry,
    checkboxId: props.layer.is_filterable_in_legend && entry.filter ? `${legendId}-${index}` : undefined,
  }));
});
</script>
