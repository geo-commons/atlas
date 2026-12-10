<template>
  <div class="related-table-scroll tw-min-w-0 tw-max-w-full">
    <div
      class="table-viewport tw-relative tw-overflow-auto tw-max-h-[70dvh] focus-visible:tw-outline focus-visible:tw-outline-2 focus-visible:tw-outline-current focus-visible:-tw-outline-offset-2"
      tabindex="0"
      role="region"
      :aria-label="title"
    >
      <div
        class="tw-w-max tw-min-w-full [&_thead]:tw-sticky [&_thead]:tw-top-0 [&_thead]:tw-z-[1] [&_thead]:tw-bg-[var(--color-grey-40)] [&_th]:!tw-bg-[var(--color-grey-40)] [&_th]:tw-max-w-[18rem] [&_td]:tw-max-w-[18rem] [&_th]:[overflow-wrap:anywhere] [&_td]:[overflow-wrap:anywhere]"
      >
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();
</script>
