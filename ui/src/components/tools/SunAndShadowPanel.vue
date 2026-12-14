<template>
  <div class="tools-panel__button-container">
    <button
      v-tippy="{ placement: 'bottom' }"
      type="button"
      class="tools-panel__button"
      :class="{ 'tools-panel__button--active': expanded || showShadows }"
      aria-label="Zon en schaduw"
      :aria-expanded="expanded"
      :aria-controls="expanded ? menuId : undefined"
      content="Zon en schaduw"
      @click="toggleMenu"
    >
      <span class="pi pi-sun !tw-text-xl" aria-hidden="true" />
    </button>
    <Transition name="fade">
      <div v-if="expanded" :id="menuId" class="tools-panel__draw-bar sun-and-shadow-menu tw-overflow-hidden">
        <div class="tools-panel__draw-menu">
          <button
            v-tippy="{ placement: 'bottom' }"
            type="button"
            class="tools-panel__button"
            :class="{ 'tools-panel__button--active': showShadows }"
            aria-label="Toon schaduwen"
            :aria-pressed="showShadows"
            content="Toon schaduwen"
            @click="showShadows = !showShadows"
          >
            <span class="pi pi-moon !tw-text-xl" aria-hidden="true" />
          </button>
        </div>
        <div class="tools-panel__draw-menu">
          <button
            :id="dateLabelId"
            v-tippy="{ placement: 'bottom' }"
            type="button"
            class="tools-panel__button"
            :class="{ 'tools-panel__button--active': datePickerExpanded }"
            aria-label="Datum en tijd"
            aria-haspopup="dialog"
            :aria-expanded="datePickerExpanded"
            :aria-controls="datePickerExpanded ? datePanelId : undefined"
            content="Datum en tijd"
            @click="toggleDatePicker"
          >
            <span class="pi pi-calendar !tw-text-xl" aria-hidden="true" />
          </button>
        </div>
        <button
          v-tippy="{ placement: 'bottom' }"
          type="button"
          class="tools-panel__button"
          aria-label="Nu"
          content="Gebruik de huidige datum en tijd"
          @click="resetTime"
        >
          <span class="pi pi-clock !tw-text-xl" aria-hidden="true" />
        </button>
      </div>
    </Transition>
    <Popover
      ref="datePopover"
      :pt="{
        root: {
          id: datePanelId,
          'aria-labelledby': dateLabelId,
          'aria-describedby': invalidTime ? errorId : undefined,
        },
        content: { class: 'tw-max-h-[calc(100dvh-20px)] tw-overflow-y-auto !tw-p-2' },
      }"
      @show="datePickerExpanded = true"
      @hide="datePickerExpanded = false"
    >
      <div class="tw-flex tw-flex-col tw-gap-2">
        <DatePicker
          :model-value="pickerDate"
          inline
          show-time
          hour-format="24"
          :invalid="invalidTime"
          :pt="{ panel: { class: '!tw-border-0 !tw-p-0' }, pcPrevButton: { root: { autofocus: true } } }"
          @update:model-value="changeTime"
        />
        <Message v-if="invalidTime" :id="errorId" severity="error" size="small">
          Kies een geldige datum en tijd in Nederland.
        </Message>
      </div>
    </Popover>
  </div>
</template>

<script setup lang="ts">
import DatePicker from "primevue/datepicker";
import Message from "primevue/message";
import Popover from "primevue/popover";
import { ref, shallowRef, useId, useTemplateRef, watch } from "vue";
import { fromAmsterdamPickerDate, toAmsterdamPickerDate } from "@/utils/date-formatter";

const emit = defineEmits<{
  change: [showShadows: boolean, date: Date | null];
}>();

const datePopover = useTemplateRef<InstanceType<typeof Popover>>("datePopover");
const menuId = useId();
const datePanelId = useId();
const dateLabelId = useId();
const errorId = useId();
const expanded = ref(false);
const datePickerExpanded = ref(false);
const showShadows = ref(false);
const pickerDate = shallowRef<Date | null>(null);
const selectedTime = shallowRef<Date | null>(null);
const invalidTime = ref(false);

watch([showShadows, selectedTime], ([enabled, instant]) => emit("change", enabled, instant));

/** Opens or closes the menu without changing the shadows or their time. */
const toggleMenu = () => {
  expanded.value = !expanded.value;
  if (!expanded.value) {
    datePopover.value?.hide();
  }
};

/**
 * Opens or closes the date picker. Update the displayed time when the live clock is in use.
 *
 * @param event - The click on the button that holds the picker in place.
 */
const toggleDatePicker = (event: MouseEvent) => {
  if (!datePickerExpanded.value && !selectedTime.value && !invalidTime.value) {
    pickerDate.value = toAmsterdamPickerDate();
  }
  datePopover.value?.toggle(event);
};

/**
 * Saves the chosen time in the Netherlands. Keep the last valid time for the shadows.
 *
 * @param value - The value sent by the date picker. Only a single date can be used.
 */
const changeTime = (value: Date | (Date | null)[] | null | undefined) => {
  pickerDate.value = value instanceof Date ? value : null;
  const instant = pickerDate.value ? fromAmsterdamPickerDate(pickerDate.value) : null;
  invalidTime.value = instant === null;
  if (instant) {
    selectedTime.value = instant;
  }
};

/** Switches back to the live clock and clears any date error. */
const resetTime = () => {
  pickerDate.value = toAmsterdamPickerDate();
  invalidTime.value = false;
  selectedTime.value = null;
};
</script>

<style scoped>
.sun-and-shadow-menu {
  grid-template-columns: repeat(3, 1fr);
}
</style>
