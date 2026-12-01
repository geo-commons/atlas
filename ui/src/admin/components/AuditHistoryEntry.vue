<script setup lang="ts">
import { getAuditActionIndicator, getAuditValueDisplay, type IAuditDetail } from "@/admin/utils/audit-event";
import type { IAuditLogEntry } from "@/admin/types/audit-log";
import { formatDateValue } from "@/utils/date-formatter";
import { computed } from "vue";
import Card from "primevue/card";
import Tag from "primevue/tag";

const props = defineProps<{ entry: IAuditLogEntry }>();

const details = computed<IAuditDetail[]>(() =>
  props.entry.changes.map((change) => ({
    field: change.field,
    oldValue: change.old_value,
    newValue: change.new_value,
    value: change.value,
  })),
);
</script>

<template>
  <div class="history-meta">
    <Tag
      :value="getAuditActionIndicator(entry.action_id).label"
      :severity="getAuditActionIndicator(entry.action_id).severity"
      :icon="getAuditActionIndicator(entry.action_id).icon"
    />
    <span>{{ formatDateValue(entry.date) }} · {{ entry.actor }}</span>
  </div>
  <p class="history-summary">{{ entry.summary }}</p>
  <div v-if="details.length" class="history-changes">
    <Card
      v-for="(detail, index) in details"
      :key="index"
      :pt="{
        root: {
          class:
            '!tw-w-full !tw-min-w-0 !tw-border !tw-border-solid !tw-border-[var(--color-grey-20)] !tw-bg-[#fafafa] !tw-text-black !tw-shadow-none',
        },
        body: { class: '!tw-p-3' },
        content: { class: '!tw-p-0' },
      }"
    >
      <template #content>
        <p v-if="detail.field" class="history-change-field">{{ detail.field }}</p>
        <div
          v-if="
            detail.oldValue !== undefined &&
            (getAuditValueDisplay(detail.oldValue).isJson || getAuditValueDisplay(detail.newValue ?? String()).isJson)
          "
          class="tw-mt-1 tw-grid tw-grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] tw-items-center tw-gap-2"
        >
          <div class="tw-min-w-0">
            <pre
              class="history-change-old tw-m-0 tw-overflow-x-auto tw-rounded tw-bg-[var(--color-grey-20)] tw-px-2 tw-py-1 tw-font-mono tw-text-sm tw-whitespace-pre-wrap"
            ><code>{{ getAuditValueDisplay(detail.oldValue).value }}</code></pre>
          </div>
          <span class="history-change-arrow tw-m-0">→</span>
          <div class="tw-min-w-0">
            <pre
              class="tw-m-0 tw-overflow-x-auto tw-rounded tw-bg-[var(--color-grey-20)] tw-px-2 tw-py-1 tw-font-mono tw-text-sm tw-whitespace-pre-wrap"
            ><code>{{ getAuditValueDisplay(detail.newValue ?? String()).value }}</code></pre>
          </div>
        </div>
        <p v-else-if="detail.oldValue !== undefined" class="history-change-values tw-break-all tw-whitespace-pre-wrap">
          <span class="history-change-old">{{ detail.oldValue }}</span>
          <span class="history-change-arrow">→</span>
          <span>{{ detail.newValue }}</span>
        </p>
        <p v-else class="history-change-value tw-break-words tw-whitespace-pre-wrap">{{ detail.value }}</p>
      </template>
    </Card>
  </div>
  <p v-else class="history-change-value tw-whitespace-pre-wrap">{{ entry.details || "Geen details beschikbaar." }}</p>
</template>

<style scoped>
.history-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--color-text-grey);
}

.history-summary {
  margin: 0.75rem 0;
  font-weight: 600;
}

.history-changes {
  display: grid;
  gap: 0.5rem;
}

.history-change-field,
.history-change-values,
.history-change-value {
  margin: 0;
}

.history-change-field {
  margin-top: 0.25rem;
  font-weight: 600;
}

.history-change-values,
.history-change-value {
  margin-top: 0.25rem;
}

.history-change-old {
  color: var(--color-text-grey);
}

.history-change-arrow {
  margin: 0 0.5rem;
  color: var(--color-text-grey);
}
</style>
