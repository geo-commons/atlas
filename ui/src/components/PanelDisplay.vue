<template>
  <div class="panel" :class="{ expand }" role="region" :aria-label="title" @keydown.esc.stop="emit('hide-panel')">
    <div class="panel-header tw-relative">
      <slot name="header">
        <button
          type="button"
          class="expand-icon after:tw-absolute after:tw-inset-0"
          :aria-label="expand ? 'Paneel verkleinen' : 'Paneel vergroten'"
          @click="expand = !expand"
        >
          <ChevronUpIcon v-if="!expand" />
          <ChevronDownIcon v-else />
        </button>
        <h3>
          {{ title }}
        </h3>
        <div v-if="badge" class="counter tw-me-3">
          {{ badge }}
        </div>
        <PrimaryButton
          ref="closeButton"
          :aria-label="title + ' sluiten'"
          class="close-btn"
          size="large"
          @on-button-click="emit('hide-panel')"
        >
          <close-icon class="icon __black" />
        </PrimaryButton>
      </slot>
    </div>
    <!-- Keep OpenVue's absolutely positioned focus targets inside the scrollable panel. -->
    <div v-show="!loading" class="content" tabindex="-1">
      <slot />
    </div>
    <Spinner v-if="loading" class="!tw-min-h-0 tw-flex-1" size="medium" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from "vue";
import PrimaryButton from "./PrimaryButton.vue";
import Spinner from "@/components/Spinner.vue";
import CloseIcon from "../assets/icons/close-icon.svg";
import ChevronUpIcon from "../assets/icons/chevron-up-icon.svg";
import ChevronDownIcon from "../assets/icons/chevron-down-icon.svg";

defineProps<{ title: string; loading?: boolean; badge?: number }>();
const emit = defineEmits<{ "hide-panel": [] }>();
const expand = ref(false);
const closeButton = useTemplateRef("closeButton");

/** Give the panel a stable focus target when its content changes. */
const focusCloseButton = () => closeButton.value?.$el.focus();
onMounted(focusCloseButton);
defineExpose({ focusCloseButton });
</script>

<style scoped>
.panel {
  z-index: 2;
  background: white;
  box-shadow: var(--shadow-normal);
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  gap: 8px;
  align-items: center;
  border-bottom: 1px solid var(--color-grey-30);
}

@media (max-width: 1024px) {
  .panel {
    height: calc(40 * var(--vh));
  }

  .panel.expand {
    height: 100%;
  }

  .panel-header {
    padding: 8px 16px;
    cursor: pointer;
  }
}

@media (min-width: 1025px) {
  .panel {
    height: 100%;
    max-width: var(--width-detail);
  }

  .panel.expand {
    max-width: 100%;
  }

  .panel-header {
    padding: 12px 16px;
  }

  .expand-icon {
    display: none;
  }
}

.close-btn {
  margin-left: auto;
}

h3 {
  font-size: var(--font-size-large);
}

.content {
  position: relative;
  flex: 1;
  overflow-y: auto;
}

:deep([role="listbox"]:focus-visible .focused-option) {
  outline: 2px solid currentColor;
  outline-offset: -3px;
}
</style>
