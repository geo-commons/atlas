<template>
  <div
    v-if="showScrollbars"
    ref="topScrollbar"
    class="tw-mb-1 tw-min-h-4 tw-shrink-0 tw-overflow-x-auto tw-overflow-y-hidden"
    tabindex="-1"
    aria-hidden="true"
    @scroll="scrollFromBar"
  >
    <div class="tw-h-px" :style="{ width: `calc(100% + ${scrollRange}px)` }" />
  </div>
  <div class="table-frame tw-relative tw-flex tw-flex-col tw-min-h-0 tw-min-w-0">
    <div
      ref="viewport"
      :style="
        showScrollbars
          ? { marginBottom: -scrollbarHeight + 'px', scrollbarWidth: hasVerticalScroll ? undefined : 'none' }
          : undefined
      "
      :class="{ 'table-viewport': !plain }"
      class="tw-relative tw-overflow-auto tw-min-h-0 focus-visible:tw-outline focus-visible:tw-outline-2 focus-visible:tw-outline-current focus-visible:-tw-outline-offset-2"
      tabindex="0"
      role="region"
      :aria-label="title"
      :aria-busy="loading"
      @scroll="scrollFromTable"
    >
      <div
        ref="content"
        :inert="loading"
        class="table-content tw-box-border tw-w-max tw-min-w-full"
        :style="{ '--scrollbar-width': scrollbarWidth + 'px' }"
        :class="{
          '[&_thead]:tw-sticky [&_thead]:tw-top-0 [&_thead]:tw-z-[1] [&_thead]:tw-bg-[var(--color-grey-40)] [&_th]:!tw-bg-[var(--color-grey-40)]':
            !plain,
        }"
      >
        <slot />
      </div>
    </div>
    <div
      v-if="scrollRange > 0"
      aria-hidden="true"
      class="scroll-hints"
      :class="{ left: canScrollLeft, right: canScrollRight }"
      :style="{ width: viewportWidth + 'px', height: viewportHeight + 'px' }"
    />
    <div
      v-if="loading"
      class="tw-absolute tw-inset-0 tw-z-[3] tw-grid tw-place-items-center tw-bg-white/70 tw-pointer-events-none"
    >
      <ProgressSpinner aria-label="Tabel laden" stroke-width="2" style="width: 48px; height: 48px" />
    </div>
  </div>
  <div
    v-if="showScrollbars"
    ref="bottomScrollbar"
    class="tw-mt-1 tw-min-h-4 tw-shrink-0 tw-overflow-x-auto tw-overflow-y-hidden"
    tabindex="-1"
    aria-hidden="true"
    @scroll="scrollFromBar"
  >
    <div class="tw-h-px" :style="{ width: `calc(100% + ${scrollRange}px)` }" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useMediaQuery, useResizeObserver } from "@vueuse/core";

defineProps<{ title: string; plain?: boolean; loading?: boolean }>();

const topScrollbar = useTemplateRef("topScrollbar");
const bottomScrollbar = useTemplateRef("bottomScrollbar");
const scrollbarHeight = ref(0);
const scrollbarWidth = ref(0);
const hasVerticalScroll = ref(false);
const viewport = useTemplateRef("viewport");
const content = useTemplateRef("content");
const viewportWidth = ref(0);
const viewportHeight = ref(0);
const scrollRange = ref(0);
const desktop = useMediaQuery("(min-width: 1025px) and (pointer: fine)");
const showScrollbars = computed(() => desktop.value && scrollRange.value > 0);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);

defineExpose({ scrollTo: (options: { top: number; left?: number }) => viewport.value?.scrollTo(options) });

const scrollFromBar = (event: Event) => {
  const bar = event.currentTarget as HTMLElement;
  const table = viewport.value;
  if (!bar.clientWidth || !table || bar.scrollLeft === table.scrollLeft) return;

  table.scrollLeft = bar.scrollLeft;
};

const scrollFromTable = () => {
  const table = viewport.value;
  if (!table?.clientWidth) return;

  canScrollLeft.value = table.scrollLeft > 1;
  canScrollRight.value = table.scrollLeft < scrollRange.value - 1;
  for (const bar of [topScrollbar.value, bottomScrollbar.value]) {
    if (bar && bar.scrollLeft !== table.scrollLeft) bar.scrollLeft = table.scrollLeft;
  }
};

watch(desktop, scrollFromTable, { flush: "post" });

useResizeObserver([viewport, content], async () => {
  const table = viewport.value;
  if (!table?.clientWidth) return;

  hasVerticalScroll.value = table.scrollHeight > table.clientHeight;
  scrollbarHeight.value = table.offsetHeight - table.clientHeight;
  scrollbarWidth.value = table.offsetWidth - table.clientWidth;
  viewportWidth.value = table.clientWidth;
  viewportHeight.value = table.clientHeight;
  scrollRange.value = table.scrollWidth - table.clientWidth;
  // Wait for both scrollbars to have the same scroll range as the table.
  await nextTick();
  scrollFromTable();
});
</script>

<style scoped>
.table-frame {
  /* Clip the viewport's own horizontal scrollbar while keeping vertical scrolling native. */
  overflow: clip;
  --start-inset: var(--table-inset, 0px);
  --end-inset: var(--table-inset-end, var(--start-inset));
  margin-inline-start: calc(-1 * var(--start-inset));
  margin-inline-end: calc(-1 * var(--end-inset));
}

.table-content {
  /* The vertical scrollbar already occupies part of the end inset. */
  padding-inline: var(--start-inset) max(0px, var(--end-inset) - var(--scrollbar-width));
}

.scroll-hints {
  position: absolute;
  inset: 0;
  /* The frame can shrink before ResizeObserver updates the measured size. */
  max-width: 100%;
  max-height: 100%;
  z-index: 2;
  pointer-events: none;
}

.scroll-hints.left::before,
.scroll-hints.right::after {
  content: "";
  position: absolute;
  inset-block: 0;
  width: min(4rem, 18%);
  background: linear-gradient(to right, var(--color-white), transparent);
}

.scroll-hints.right::after {
  right: 0;
  transform: scaleX(-1);
}

.table-viewport {
  max-height: 70dvh;
}

.related-data-dialog .table-viewport {
  max-height: none;
}
</style>
