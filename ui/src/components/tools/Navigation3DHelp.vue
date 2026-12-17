<template>
  <div class="bottom-right-buttons" @keydown.esc="closeHelp">
    <div class="ui-button-wrapper">
      <button
        ref="helpButton"
        v-tippy="{ placement: 'left' }"
        type="button"
        class="iconbutton"
        :class="{ isActive: isOpen }"
        content="3D-bediening"
        aria-label="3D-bediening"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? panelId : undefined"
        @click="isOpen = !isOpen"
      >
        <InformationCircleIcon class="icon" aria-hidden="true" />
      </button>
    </div>
    <Transition name="fade">
      <section v-if="isOpen" :id="panelId" :aria-labelledby="titleId" class="bottom-right-popup navigation-help">
        <div class="tw-flex tw-items-center tw-justify-between tw-gap-2">
          <h2 :id="titleId" class="tw-m-0 tw-text-base tw-font-semibold">3D-bediening</h2>
          <Button
            type="button"
            icon="pi pi-times"
            severity="secondary"
            size="small"
            text
            rounded
            aria-label="Sluit uitleg over 3D-bediening"
            @click="closeHelp"
          />
        </div>
        <p class="tw-mb-2">Sleep om de kaart te verplaatsen en scroll om te zoomen.</p>
        <p>
          Houd de middelste muisknop ingedrukt of gebruik <strong>Shift + linkermuisknop</strong>. Sleep zijwaarts om te
          draaien en omhoog of omlaag om te kantelen.
        </p>
      </section>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from "@vueuse/core";
import Button from "openvue/button";
import { onMounted, useId, useTemplateRef } from "vue";
import InformationCircleIcon from "@/assets/icons/information-circle-outline-icon.svg";

const isOpen = defineModel<boolean>("open", { required: true });
const helpButton = useTemplateRef<HTMLButtonElement>("helpButton");
const panelId = useId();
const titleId = useId();
const hasSeenHelp = useLocalStorage("atlas:3d-navigation-help-seen", false, { writeDefaults: false });

onMounted(() => {
  if (!hasSeenHelp.value) {
    isOpen.value = true;
    hasSeenHelp.value = true;
  }
});

const closeHelp = () => {
  if (!isOpen.value) {
    return;
  }

  isOpen.value = false;
  helpButton.value?.focus();
};
</script>

<style scoped>
.navigation-help {
  width: min(19rem, calc(100vw - 2 * var(--padding-screen)));
  font-size: var(--font-size-small);
}
</style>
