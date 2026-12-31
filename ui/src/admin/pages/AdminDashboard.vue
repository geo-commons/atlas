<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import Card from "openvue/card";
import { adminNavigationGroups } from "@/admin/constants/navigation";
import { apiFetch } from "@/utils/api-helpers";

const mainMapId = ref<number | null>(null);
const dashboardGroups = computed(() =>
  adminNavigationGroups.map((group) => ({
    ...group,
    items: group.items.some((item) => item.path === "/maps")
      ? [{ label: "Hoofdkaart", path: `/maps/update/${mainMapId.value}`, icon: "pi-map" }, ...group.items]
      : group.items,
  })),
);

onMounted(async () => {
  try {
    const response = await apiFetch("/atlas/api/v1/maps/?is_main=True&page_size=1");
    if (!response.ok) {
      return;
    }
    const data = await response.json();
    mainMapId.value = data.results?.[0]?.id ?? null;
  } catch (error) {
    console.error("Could not fetch main map", error);
  }
});
</script>

<template>
  <div class="container __admin admin-dashboard !tw-pt-8">
    <div class="dashboard-heading tw-mb-9">
      <div>
        <h1 class="!tw-mb-2 !tw-mt-0">Dashboard</h1>
        <p class="tw-m-0 tw-text-admin-muted">Beheer je kaarten, data en toegang tot Atlas.</p>
      </div>
    </div>

    <section v-for="group in dashboardGroups" :key="group.label" class="dashboard-section tw-mb-8">
      <h2 class="tw-mb-3.5 tw-mt-0 tw-text-[17px] tw-font-bold tw-text-admin-text">{{ group.label }}</h2>
      <div class="dashboard-cards tw-grid tw-grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] tw-gap-4">
        <Card v-for="item in group.items" :key="item.path" class="dashboard-card">
          <template #content>
            <component
              :is="item.external ? 'a' : RouterLink"
              v-bind="
                item.external ? { href: item.path, target: '_blank', rel: 'noopener noreferrer' } : { to: item.path }
              "
              class="dashboard-link tw-flex tw-h-full tw-min-h-24 tw-items-center tw-gap-3.5 tw-rounded-xl tw-p-5 tw-font-bold tw-text-admin-text tw-no-underline"
              :aria-label="item.label"
            >
              <span
                class="tw-grid tw-h-[42px] tw-w-[42px] tw-shrink-0 tw-place-items-center tw-rounded-[10px] tw-bg-admin-primary-hover tw-text-[19px] tw-text-admin-primary"
                ><i :class="['pi', item.icon]" aria-hidden="true"
              /></span>
              <span>{{ item.label }}</span>
            </component>
          </template>
        </Card>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Keep these selectors to override the OpenVue card theme. */
.dashboard-card {
  @apply tw-rounded-xl tw-border tw-border-solid tw-border-admin-border tw-shadow-[0_2px_6px_#25334b04];
}

.dashboard-card:has(a:hover),
.dashboard-card:has(a:focus-visible) {
  @apply tw-border-admin-primary tw-shadow-[0_4px_16px_#25334b0a];
}

.dashboard-card :deep(.p-card-body),
.dashboard-card :deep(.p-card-content) {
  @apply tw-gap-0 tw-p-0;
}
</style>
