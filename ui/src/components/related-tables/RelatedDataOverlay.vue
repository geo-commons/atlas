<template>
  <div class="tw-min-w-0">
    <div
      class="tw-flex tw-items-center tw-justify-between tw-gap-2 tw-py-2 tw-border-0 tw-border-b tw-border-solid tw-border-[var(--color-grey-20)]"
    >
      <Button
        v-tippy
        content="Open de tabel in een apart paneel"
        label="Vergroot tabel"
        icon="pi pi-arrow-up-right-and-arrow-down-left-from-center"
        outlined
        severity="secondary"
        size="small"
        :aria-label="`Vergroot tabel ${title}`"
        aria-haspopup="dialog"
        @click="visible = true"
      />
      <Teleport v-if="hasMoreColumns" :to="overlayControls" :disabled="!overlayControls">
        <div class="tw-flex tw-gap-1">
          <Button
            v-tippy
            content="Scroll naar links"
            icon="pi pi-chevron-left"
            outlined
            severity="secondary"
            size="small"
            aria-label="Scroll tabel naar links"
            :disabled="!canScrollLeft"
            @click="scrollTable(-1)"
          />
          <Button
            v-tippy
            content="Scroll naar rechts"
            icon="pi pi-chevron-right"
            outlined
            severity="secondary"
            size="small"
            aria-label="Scroll tabel naar rechts"
            :disabled="!canScrollRight"
            @click="scrollTable(1)"
          />
        </div>
      </Teleport>
    </div>
    <div ref="inlineContent" />
    <Dialog
      v-model:visible="visible"
      modal
      block-scroll
      dismissable-mask
      :draggable="false"
      :header="title"
      class="related-data-dialog tw-box-border tw-w-full tw-h-full !tw-max-h-full max-[1025px]:!tw-rounded-none"
      :pt="{
        mask: 'tw-box-border min-[1025px]:tw-p-6',
        content: 'tw-flex tw-flex-col tw-min-h-0 !tw-overflow-hidden',
      }"
    >
      <div ref="overlayControls" class="tw-flex tw-shrink-0 tw-justify-end [&:not(:empty)]:tw-pb-2" />
      <!-- Stretch the table up to its scroll viewport, so only the rows scroll and the footer stays in view -->
      <div
        ref="overlayContent"
        class="tw-flex tw-flex-col tw-flex-1 tw-min-h-0 [&_:is(.related-table-body,.related-table-scroll)]:tw-flex [&_:is(.related-table-body,.related-table-scroll)]:tw-flex-col [&_:is(.related-table-body,.related-table-scroll)]:tw-flex-1 [&_:is(.related-table-body,.related-table-scroll)]:tw-min-h-0 [&_.table-viewport]:tw-flex-1 [&_.table-viewport]:tw-min-h-0 [&_.table-viewport]:tw-max-h-none"
      />
    </Dialog>
    <Teleport v-if="inlineContent" :to="overlayContent ?? inlineContent">
      <slot :close="close" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from "vue";
import { useEventListener, useMutationObserver, useResizeObserver } from "@vueuse/core";

defineProps<{ title: string }>();
defineSlots<{ default(props: { close: () => void }): unknown }>();

const visible = ref(false);
const inlineContent = useTemplateRef("inlineContent");
const overlayControls = useTemplateRef("overlayControls");
const overlayContent = useTemplateRef("overlayContent");

const tableViewport = ref<HTMLElement | null>(null);
const hasMoreColumns = ref(false);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);

const updateScrollControls = () => {
  const viewport = tableViewport.value;
  const maxScrollLeft = viewport ? viewport.scrollWidth - viewport.clientWidth : 0;
  hasMoreColumns.value = maxScrollLeft > 1;
  canScrollLeft.value = !!viewport && viewport.scrollLeft > 1;
  canScrollRight.value = !!viewport && viewport.scrollLeft < maxScrollLeft - 1;
};

const updateTableViewport = () => {
  tableViewport.value = (overlayContent.value ?? inlineContent.value)?.querySelector(".table-viewport") ?? null;
  updateScrollControls();
};

onMounted(async () => {
  await nextTick();
  updateTableViewport();
});
useMutationObserver([inlineContent, overlayContent], updateTableViewport, { childList: true, subtree: true });
useResizeObserver(
  [tableViewport, computed(() => tableViewport.value?.firstElementChild as HTMLElement | null)],
  updateScrollControls,
);
useEventListener(tableViewport, "scroll", updateScrollControls, { passive: true });

const scrollTable = (direction: number) => {
  const viewport = tableViewport.value;
  if (!viewport) return;

  viewport.scrollBy({ left: direction * viewport.clientWidth * 0.8, behavior: "smooth" });
};

const close = () => {
  visible.value = false;
};
</script>
