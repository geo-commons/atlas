<template>
  <div class="tools-panel__button-container">
    <Button
      v-tippy="{ placement: 'bottom' }"
      unstyled
      type="button"
      class="tools-panel__button"
      :class="{ 'tools-panel__button--active': measurement }"
      :aria-expanded="Boolean(measurement)"
      :aria-controls="measurement ? menuId : undefined"
      aria-label="Opmeten"
      content="Opmeten"
      @click="emit('set-enabled', !measurement)"
    >
      <RulerIcon class="icon" />
    </Button>
    <Transition name="fade">
      <div v-if="measurement" :id="menuId" class="tools-panel__draw-options-menu">
        <Button
          v-tippy="{ placement: 'bottom' }"
          unstyled
          type="button"
          class="tools-panel__option tools-panel__option--rectangle disabled:tw-text-[var(--color-grey-80)]"
          :disabled="measurement.step === 'first'"
          aria-label="Wis meting"
          content="Wis meting"
          @click="emit('set-enabled', true)"
        >
          <DeleteIcon />
        </Button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import Button from "primevue/button";
import { useId } from "vue";
import DeleteIcon from "@/assets/icons/delete-icon.svg";
import RulerIcon from "@/assets/icons/ruler-icon.svg";
import type { TCesiumMeasurement } from "@/components/MapRenderer/renderers/Cesium/measurement";

defineProps<{ measurement: TCesiumMeasurement | null }>();
const emit = defineEmits<{ "set-enabled": [enabled: boolean] }>();
const menuId = useId();
</script>
