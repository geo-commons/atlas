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
            class="breadcrumb-link tw-min-h-8 tw-px-2 tw-rounded-[var(--radius-normal)]"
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
  <div :class="{ 'expandable-table': expandable }">
    <button
      v-if="expandable"
      v-tippy
      type="button"
      class="expand-table iconbutton __round"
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

<style scoped>
.breadcrumb-link {
  color: var(--color-text-grey);
}

.breadcrumb-link:hover,
.breadcrumb-link:focus-visible {
  color: var(--color-black);
  background: var(--color-grey-40);
}

.breadcrumb-link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.expandable-table {
  --expand-size: 44px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

/* Reserve rows 1 and 3 for the optional scrollbars. */
.expandable-table > :deep(.table-frame) {
  grid-area: 2 / 1 / auto / -1;
}

.expandable-table > :deep(.table-pagination) {
  grid-row: 4;
}

/* Keep the last sort control clear of the expand button. */
.expandable-table > :deep(.table-frame th:last-child) {
  padding-inline-end: calc(var(--expand-size) + 0.5rem);
}

.expand-table {
  grid-area: 2 / 1;
  place-self: start end;
  z-index: 3;
  width: var(--expand-size);
  height: var(--expand-size);
  background: var(--color-white);
  color: var(--color-text-grey);
  border: 1px solid var(--color-grey-20);
}

@media (max-width: 1024px) {
  .expandable-table:has(> .table-pagination) {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 0.5rem;
  }

  .expandable-table > :deep(.table-pagination) {
    grid-area: 1 / 1;
    border-top: 0;
  }

  .expandable-table:has(> .table-pagination) > :deep(.table-frame) {
    --expand-size: 0px;
  }

  .expandable-table:has(> .table-pagination) .expand-table {
    grid-area: 1 / 2;
    align-self: center;
  }
}

@media (min-width: 1025px) and (hover: hover) and (pointer: fine) and (not (any-pointer: coarse)) {
  .expandable-table {
    --expand-size: 36px;
  }

  .expand-table {
    opacity: 0;
    pointer-events: none;
  }

  .expandable-table:hover .expand-table,
  .expandable-table:has(:focus-visible) .expand-table {
    opacity: 1;
    pointer-events: auto;
  }
}
</style>
