<template>
  <AccordionPanel :value="value" class="!tw-border-b !tw-border-[var(--color-grey-20)]">
    <AccordionHeader
      class="!tw-justify-start !tw-gap-2 !-tw-mx-2 !tw-my-1 !tw-box-border !tw-w-[calc(100%+1rem)] !tw-px-2 !tw-py-[10px] !tw-rounded-[var(--radius-normal)] hover:!tw-bg-[var(--color-hover)] !tw-border-0 !tw-text-base !tw-font-[var(--font-weight-bold)]"
    >
      <span class="tw-min-w-0 tw-text-left [text-wrap:balance] [overflow-wrap:anywhere]">
        {{ title }}
        <span
          v-if="displayCount !== null"
          class="tw-inline-block tw-ml-1 tw-align-middle tw-px-[7px] tw-py-0.5 tw-rounded-[var(--radius-normal)] tw-bg-[var(--color-active)] tw-text-[var(--color-text-grey)] tw-text-[length:var(--font-size-small)] tw-font-[var(--font-weight-normal)]"
          >{{ displayCount }}</span
        >
      </span>
      <template #toggleicon>
        <span
          class="pi pi-chevron-right -tw-order-1 tw-shrink-0 !tw-text-[12px] tw-text-[var(--color-text-grey)] [[aria-expanded=true]>&]:tw-rotate-90"
          aria-hidden="true"
        />
      </template>
    </AccordionHeader>
    <AccordionContent :pt="{ content: { class: '!tw-p-0 tw-min-w-0' }, contentWrapper: { class: 'tw-min-w-0' } }">
      <slot :set-count="setCount" />
    </AccordionContent>
  </AccordionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";

const props = defineProps<{
  value: string | number;
  title: string;
  resultCount?: number | null;
}>();

defineSlots<{
  default(props: { setCount: (count: number) => void }): unknown;
}>();

const count = ref<number | null>(null);
const displayCount = computed(() => props.resultCount ?? count.value);

const setCount = (newCount: number) => {
  count.value = newCount;
};
</script>
