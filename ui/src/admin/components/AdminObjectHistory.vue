<script setup lang="ts">
import { apiFetch } from "@/utils/api-helpers";
import AuditHistoryEntry from "@/admin/components/AuditHistoryEntry.vue";
import type { IAuditLogEntry } from "@/admin/types/audit-log";
import { computed, ref, watch } from "vue";
import Accordion from "primevue/accordion";
import Drawer from "primevue/drawer";
import Button from "primevue/button";

interface IAuditLogResponse {
  next: string | null;
  results: IAuditLogEntry[];
}

const props = defineProps<{
  modelLabel: string;
  objectId: string | number;
}>();

const isOpen = ref(false);
const historyButton = ref<InstanceType<typeof Button> | null>(null);
const isLoading = ref(false);
const entries = ref<IAuditLogEntry[]>([]);
const openEntryIds = ref<string[]>([]);
const nextUrl = ref<string | null>(null);

const historyUrl = computed(() => {
  const query = new URLSearchParams({ model: props.modelLabel, object_id: String(props.objectId), page_size: "10" });
  return `/atlas/api/v1/audit-logs/?${query.toString()}`;
});

const loadHistory = async (url = historyUrl.value, append = false): Promise<void> => {
  isLoading.value = true;
  try {
    const response = await apiFetch(url);
    if (!response.ok) {
      return;
    }

    const data: IAuditLogResponse = await response.json();
    entries.value = append ? [...entries.value, ...data.results] : data.results;
    const loadedEntryIds = data.results.map((entry) => String(entry.id));
    openEntryIds.value = append ? [...openEntryIds.value, ...loadedEntryIds] : loadedEntryIds;
    nextUrl.value = data.next;
  } finally {
    isLoading.value = false;
  }
};

const openHistory = async (): Promise<void> => {
  isOpen.value = true;
  await loadHistory();
};

const restoreFocus = (): void => {
  historyButton.value?.$el?.focus();
};

watch(
  () => [props.modelLabel, props.objectId],
  async () => {
    entries.value = [];
    openEntryIds.value = [];
    nextUrl.value = null;
    if (isOpen.value) {
      await loadHistory();
    }
  },
);
</script>

<template>
  <Button ref="historyButton" label="Geschiedenis" icon="pi pi-history" outlined type="button" @click="openHistory" />

  <Drawer
    v-model:visible="isOpen"
    position="right"
    header="Wijzigingsgeschiedenis"
    :style="{ width: '480px' }"
    @after-hide="restoreFocus"
  >
    <p v-if="isLoading && !entries.length">Geschiedenis laden…</p>
    <p v-else-if="!entries.length">Er zijn nog geen wijzigingen geregistreerd.</p>
    <Accordion v-else v-model:value="openEntryIds" multiple>
      <AuditHistoryEntry v-for="entry in entries" :key="entry.id" :entry="entry" />
    </Accordion>
    <button
      v-if="nextUrl"
      class="button __tertiary tw-mt-4"
      type="button"
      :disabled="isLoading"
      @click="loadHistory(nextUrl, true)"
    >
      Meer laden
    </button>
  </Drawer>
</template>
