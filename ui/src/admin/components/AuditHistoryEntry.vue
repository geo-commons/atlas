<script setup lang="ts">
import { getAuditActionIndicator, getAuditValueDisplay, type IAuditDetail } from "@/admin/utils/audit-event";
import type { IAuditLogEntry } from "@/admin/types/audit-log";
import { formatDateValue } from "@/utils/date-formatter";
import { computed } from "vue";
import AccordionContent from "primevue/accordioncontent";
import AccordionHeader from "primevue/accordionheader";
import AccordionPanel from "primevue/accordionpanel";
import Card from "primevue/card";
import Tag from "primevue/tag";

const props = defineProps<{ entry: IAuditLogEntry }>();

const details = computed<IAuditDetail[]>(() =>
  props.entry.changes.map((change) => {
    const [title, ...valueLines] = change.value?.split("\n") ?? [];
    const hasValueOnly = !change.field && change.old_value === undefined && title !== undefined;

    return {
      field: change.field ?? (hasValueOnly ? title : undefined),
      oldValue: change.old_value,
      newValue: change.new_value,
      value: hasValueOnly ? valueLines.join("\n") : change.value,
    };
  }),
);
</script>

<template>
  <AccordionPanel :value="String(entry.id)">
    <AccordionHeader class="!tw-px-0 !tw-py-3">
      <span class="tw-flex tw-min-w-0 tw-flex-1 tw-items-center tw-gap-3">
        <span class="tw-flex tw-min-w-0 tw-flex-1 tw-flex-col">
          <span class="tw-text-sm tw-font-semibold">{{ formatDateValue(entry.date) }}</span>
          <span class="tw-break-words tw-text-xs tw-font-normal tw-text-[var(--color-text-grey)]">
            {{ entry.actor }} · {{ entry.summary }}
          </span>
        </span>
        <Tag
          class="tw-mr-3 tw-shrink-0"
          :value="getAuditActionIndicator(entry.action_id).label"
          :severity="getAuditActionIndicator(entry.action_id).severity"
          :icon="getAuditActionIndicator(entry.action_id).icon"
        />
      </span>
    </AccordionHeader>
    <AccordionContent :pt="{ content: '!tw-px-0' }">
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
                (getAuditValueDisplay(detail.oldValue).isJson ||
                  getAuditValueDisplay(detail.newValue ?? String()).isJson)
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
            <p
              v-else-if="detail.oldValue !== undefined"
              class="history-change-values tw-break-all tw-whitespace-pre-wrap"
            >
              <span class="history-change-old">{{ detail.oldValue }}</span>
              <span class="history-change-arrow">→</span>
              <span>{{ detail.newValue }}</span>
            </p>
            <p v-else-if="detail.value" class="history-change-value tw-break-words tw-whitespace-pre-wrap">
              {{ detail.value }}
            </p>
          </template>
        </Card>
      </div>
      <p v-else class="history-change-value tw-whitespace-pre-wrap">
        {{ entry.details || "Geen details beschikbaar." }}
      </p>
    </AccordionContent>
  </AccordionPanel>
</template>

<style scoped>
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
