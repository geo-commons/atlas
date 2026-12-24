<template>
  <Dialog
    v-model:visible="visible"
    modal
    block-scroll
    dismissable-mask
    :draggable="false"
    :aria-labelledby="titleId"
    class="related-data-dialog tw-box-border tw-w-full tw-h-full !tw-max-h-full max-[1025px]:!tw-rounded-none"
    :pt="{
      mask: 'tw-box-border min-[1025px]:tw-p-6',
      content: 'tw-flex tw-flex-col tw-min-h-0 !tw-px-0 !tw-overflow-hidden',
    }"
    @after-hide="emit('navigate', 0)"
  >
    <template #header>
      <span v-if="!path.length" :id="titleId" class="p-dialog-title">{{ title }}</span>
      <Breadcrumb
        v-else
        :model="breadcrumbs"
        aria-label="Tabelnavigatie"
        class="!tw-p-0 tw-min-w-0"
        :pt="{
          list: '!tw-flex-wrap !tw-gap-y-1',
          item: 'tw-max-w-full [overflow-wrap:anywhere] max-sm:last:tw-basis-full',
          separator: { 'aria-hidden': true, class: 'max-sm:[&:nth-last-child(2)]:!tw-hidden' },
        }"
      >
        <template #item="{ item, label }">
          <button
            v-if="item.more"
            type="button"
            class="iconbutton __normal __outline"
            aria-label="Volledig pad tonen"
            @click="showFullPath"
          >
            …
          </button>
          <span
            v-else-if="item.depth === path.length"
            :id="titleId"
            ref="currentTitle"
            tabindex="-1"
            aria-current="page"
            class="p-dialog-title"
          >
            {{ label }}
          </span>
          <button
            v-else
            :ref="item.depth === 0 ? 'firstStep' : undefined"
            type="button"
            class="tw-min-h-8 tw-px-2 tw-rounded-[var(--radius-normal)] tw-text-[var(--color-text-grey)] hover:tw-text-black hover:tw-bg-[var(--color-grey-40)] focus-visible:tw-text-black focus-visible:tw-bg-[var(--color-grey-40)] focus-visible:tw-outline focus-visible:tw-outline-2 focus-visible:-tw-outline-offset-2 focus-visible:tw-outline-[var(--color-primary)]"
            @click="emit('navigate', item.depth)"
          >
            {{ label }}
          </button>
        </template>
      </Breadcrumb>
    </template>
    <div v-if="path.length" :key="path.length" class="tw-overflow-auto">
      <slot name="details" />
    </div>
    <div
      v-show="!path.length"
      ref="overlayContent"
      class="tw-flex tw-flex-col tw-flex-1 tw-min-h-0 [--table-inset:1.25rem] tw-px-[var(--table-inset)]"
    />
  </Dialog>
  <!-- Rows 1 and 3 are reserved for the optional scrollbars. -->
  <div
    :class="
      expandable && [
        'tw-group/table tw-grid tw-grid-cols-1 [--expand-size:44px]',
        '[&>.table-frame]:tw-row-start-2 [&>.table-frame]:tw-col-span-full [&>.table-pagination]:tw-row-start-4',
        '[&>.table-frame_th:last-child]:!tw-pe-[calc(var(--expand-size)+0.5rem)]',
        'max-[1025px]:has-[>.table-pagination]:tw-grid-cols-[minmax(0,1fr)_auto] max-[1025px]:tw-gap-x-2',
        'max-[1025px]:[&>.table-pagination]:tw-row-start-1 max-[1025px]:[&>.table-pagination]:tw-col-start-1 max-[1025px]:[&>.table-pagination]:tw-border-t-0',
        'max-[1025px]:[&:has(>.table-pagination)>.table-frame]:[--expand-size:0px]',
        '[@media(min-width:1025px)_and_(hover:hover)_and_(pointer:fine)_and_(not_(any-pointer:coarse))]:[--expand-size:36px]',
      ]
    "
  >
    <button
      v-if="expandable"
      v-tippy
      type="button"
      class="iconbutton __round tw-row-start-2 tw-col-start-1 tw-self-start tw-justify-self-end tw-z-[3] !tw-size-[var(--expand-size)] !tw-bg-white !tw-text-[var(--color-text-grey)] !tw-border !tw-border-solid !tw-border-[var(--color-grey-20)]"
      :class="[
        'max-[1025px]:group-has-[>.table-pagination]/table:tw-row-start-1 max-[1025px]:group-has-[>.table-pagination]/table:tw-col-start-2 max-[1025px]:group-has-[>.table-pagination]/table:tw-self-center',
        '[@media(min-width:1025px)_and_(hover:hover)_and_(pointer:fine)_and_(not_(any-pointer:coarse))]:tw-opacity-0',
        '[@media(min-width:1025px)_and_(hover:hover)_and_(pointer:fine)_and_(not_(any-pointer:coarse))]:tw-pointer-events-none',
        'group-hover/table:tw-opacity-100 group-hover/table:tw-pointer-events-auto group-has-[:focus-visible]/table:tw-opacity-100 group-has-[:focus-visible]/table:tw-pointer-events-auto',
      ]"
      content="Vergroot tabel"
      :aria-label="`Vergroot tabel ${title}`"
      aria-haspopup="dialog"
      @click="visible = true"
    >
      <i class="pi pi-arrow-up-right-and-arrow-down-left-from-center !tw-text-lg" aria-hidden="true" />
    </button>
    <!-- Move the existing table so sorting and pagination survive opening and closing the dialog. -->
    <Teleport :disabled="!overlayContent" :to="overlayContent ?? 'body'">
      <slot />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";

const props = withDefaults(
  defineProps<{
    title: string;
    expandable: boolean;
    path?: string[];
  }>(),
  { path: () => [] },
);

const emit = defineEmits<{ navigate: [depth: number] }>();
const visible = defineModel<boolean>("visible", { default: false });
const titleId = useId();
const firstStep = useTemplateRef<HTMLButtonElement>("firstStep");
const currentTitle = useTemplateRef("currentTitle");
const overlayContent = useTemplateRef("overlayContent");

const compact = useMediaQuery("(width < 640px)");
const expanded = ref(false);
const breadcrumbs = computed(() => {
  const steps = [props.title, ...props.path].map((label, depth) => ({ label, depth }));
  if (compact.value && !expanded.value && steps.length > 2) {
    return [{ label: "…", more: true }, ...steps.slice(-2)];
  }
  return steps;
});

const showFullPath = async () => {
  expanded.value = true;
  await nextTick();
  firstStep.value?.focus();
};

let selectedButton: HTMLElement | null = null;
watch(
  () => props.path.length,
  async (depth, previousDepth) => {
    expanded.value = false;
    if (!previousDepth && document.activeElement instanceof HTMLElement) {
      selectedButton = document.activeElement;
    }
    await nextTick();
    if (depth) {
      currentTitle.value?.focus();
    } else {
      if (visible.value) selectedButton?.focus({ preventScroll: true });
      selectedButton = null;
    }
  },
);
</script>
