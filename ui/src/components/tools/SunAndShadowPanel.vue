<template>
  <div class="tools-panel__button-container">
    <Button
      v-tippy="{ placement: 'bottom' }"
      unstyled
      type="button"
      icon="pi pi-sun !tw-text-2xl"
      class="tools-panel__button"
      :class="{ 'tools-panel__button--active': expanded || showShadows }"
      aria-label="Zon en schaduw"
      aria-haspopup="dialog"
      :aria-expanded="expanded"
      content="Zon en schaduw"
      @click="popover?.toggle($event)"
    />
  </div>
  <Popover ref="popover" :pt="{ root: { 'aria-label': 'Zon en schaduw' } }" @show="openPanel" @hide="expanded = false">
    <div class="tw-flex tw-flex-col tw-gap-3">
      <div class="tw-flex tw-items-center tw-gap-2">
        <Checkbox v-model="showShadows" binary :input-id="shadowsId" :pt="{ input: { autofocus: true } }" />
        <label :for="shadowsId">Toon schaduwen</label>
      </div>
      <div class="tw-flex tw-flex-col tw-gap-1">
        <label :for="timeId">Datum en tijd (Nederlandse tijd)</label>
        <DatePicker
          :input-id="timeId"
          :model-value="pickerDate"
          date-format="dd-mm-yy"
          show-time
          hour-format="24"
          show-icon
          fluid
          append-to="self"
          :manual-input="false"
          :invalid="invalidTime"
          :pt="{ pcInputText: { root: { 'aria-describedby': invalidTime ? errorId : undefined } } }"
          @update:model-value="changeTime"
        />
      </div>
      <Message v-if="invalidTime" :id="errorId" severity="error" size="small">
        Kies een geldige datum en tijd in Nederland.
      </Message>
      <Button type="button" label="Nu" outlined size="small" class="tw-self-start" @click="resetTime" />
    </div>
  </Popover>
</template>

<script setup lang="ts">
import Button from "primevue/button";
import Checkbox from "primevue/checkbox";
import DatePicker from "primevue/datepicker";
import Message from "primevue/message";
import Popover from "primevue/popover";
import { ref, shallowRef, useId, useTemplateRef, watch } from "vue";
import { fromAmsterdamPickerDate, toAmsterdamPickerDate } from "@/utils/date-formatter";

const emit = defineEmits<{
  change: [showShadows: boolean, date: Date | null];
}>();

const popover = useTemplateRef<InstanceType<typeof Popover>>("popover");
const shadowsId = useId();
const timeId = useId();
const errorId = useId();
const expanded = ref(false);
const showShadows = ref(false);
const pickerDate = shallowRef<Date | null>(toAmsterdamPickerDate());
const date = shallowRef<Date | null>(null);
const invalidTime = ref(false);

watch([showShadows, date], ([enabled, instant]) => emit("change", enabled, instant));

const openPanel = () => {
  expanded.value = true;
  if (!date.value && !invalidTime.value) {
    pickerDate.value = toAmsterdamPickerDate();
  }
};

const changeTime = (value: Date | (Date | null)[] | null | undefined) => {
  pickerDate.value = value instanceof Date ? value : null;
  const instant = pickerDate.value ? fromAmsterdamPickerDate(pickerDate.value) : null;
  invalidTime.value = instant === null;
  if (instant) {
    date.value = instant;
  }
};

const resetTime = () => {
  pickerDate.value = toAmsterdamPickerDate();
  invalidTime.value = false;
  date.value = null;
};
</script>
