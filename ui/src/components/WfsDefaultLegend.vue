<template>
  <div class="tw-flex tw-items-center tw-gap-2">
    <img
      v-for="symbol in symbols"
      :key="symbol.type"
      :src="symbol.url"
      :alt="symbol.label"
      class="tw-shrink-0"
      :width="LEGEND_SYMBOL_SIZE"
      :height="LEGEND_SYMBOL_SIZE"
    />
    <span>Standaardstijl</span>
  </div>
</template>

<script setup lang="ts">
import { computedAsync } from "@vueuse/core";
import { fetchWfsFeatureSchema } from "@/services/layer";
import type { ILayer } from "@/types/layer";
import type { IUser } from "@/types/user";
import { getDefaultWfsLegendSymbols, LEGEND_SYMBOL_SIZE } from "@/utils/geostyler-legend";
import { parseWfsGeometryTypes, type EWfsGeometryType } from "@/utils/wfs-describe-feature-type";

const props = defineProps<{ layer: Pick<ILayer, "name" | "source" | "url">; user?: IUser | null }>();

const symbols = computedAsync(async () => {
  const { layer, user } = props;
  const name = layer.name;
  let geometryTypes: EWfsGeometryType[] = [];

  try {
    const schema = await fetchWfsFeatureSchema(layer, user);
    geometryTypes = parseWfsGeometryTypes(name, schema);
  } catch (error) {
    console.warn("Unable to determine the WFS legend geometry for", name, error);
  }

  return getDefaultWfsLegendSymbols(geometryTypes);
}, []);
</script>
