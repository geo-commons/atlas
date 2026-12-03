<script setup lang="ts">
import AuditHistoryEntry from "@/admin/components/AuditHistoryEntry.vue";
import type { IAuditLogEntry } from "@/admin/types/audit-log";
import { computed, ref } from "vue";
import Accordion from "primevue/accordion";
import Button from "primevue/button";
import Drawer from "primevue/drawer";

const props = defineProps<{ entry: IAuditLogEntry }>();
const isOpen = ref(false);
const detailsButton = ref<InstanceType<typeof Button> | null>(null);

const restoreFocus = (): void => {
  detailsButton.value?.$el?.focus();
};

const buttonLabel = computed(() => {
  const changeCount = props.entry.changes.length;
  if (!changeCount) {
    return "Toon details";
  }

  return `Toon ${changeCount} wijziging${changeCount === 1 ? "" : "en"}`;
});
</script>

<template>
  <Button
    ref="detailsButton"
    :label="buttonLabel"
    severity="secondary"
    size="small"
    outlined
    type="button"
    @click="isOpen = true"
  />
  <Drawer
    v-model:visible="isOpen"
    position="right"
    header="Details van wijziging"
    :style="{ width: '480px' }"
    @after-hide="restoreFocus"
  >
    <p class="tw-mb-4">{{ entry.model }} · {{ entry.object }}</p>
    <Accordion :value="String(entry.id)">
      <AuditHistoryEntry :entry="entry" />
    </Accordion>
  </Drawer>
</template>
