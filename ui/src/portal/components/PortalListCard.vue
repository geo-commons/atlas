<template>
  <a
    :href="objectUrl"
    class="tw:bg-white tw:rounded-2xl tw:border tw:border-gray-200 tw:shadow-xs tw:overflow-hidden tw:hover:shadow-md tw:hover:border-(--color-primary-organization) tw:transition-all tw:cursor-pointer tw:group tw:flex tw:items-stretch tw:h-full tw:no-underline tw:text-inherit tw:w-full tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-(--color-primary-organization)"
  >
    <div class="tw:flex tw:w-full">
      <div v-if="objectType === PortalCardObjectType.Map && showThumbnail" class="tw:p-4">
        <div
          class="tw:w-40 tw:h-28 tw:sm:w-48 tw:sm:h-32 tw:bg-gray-100 tw:flex tw:items-center tw:justify-center tw:shrink-0 tw:rounded-sm tw:overflow-hidden"
        >
          <img
            :src="getImageUrl"
            alt="Voorbeeldweergave themakaart"
            class="tw:w-full tw:h-full tw:object-cover tw:group-hover:scale-105 tw:transition-transform tw:duration-300"
          />
        </div>
      </div>
      <div
        v-else
        class="tw:w-12 tw:h-12 tw:bg-gray-50 tw:rounded-xl tw:group-hover:bg-(--color-primary-organization)/10 tw:transition-colors tw:flex tw:items-center tw:justify-center tw:shrink-0 tw:m-6"
      >
        <i
          v-if="objectType === PortalCardObjectType.Map"
          class="pi pi-map tw:text-2xl tw:text-gray-700 tw:group-hover:text-(--color-primary-organization) tw:transition-colors"
          aria-hidden="true"
        ></i>
        <i
          v-else-if="objectType === PortalCardObjectType.Metadataset"
          class="pi pi-database tw:text-2xl tw:text-gray-700 tw:group-hover:text-(--color-primary-organization) tw:transition-colors"
          aria-hidden="true"
        ></i>
        <i
          v-else-if="objectType === PortalCardObjectType.Table"
          class="pi pi-chart-bar tw:text-2xl tw:text-gray-700 tw:group-hover:text-(--color-primary-organization) tw:transition-colors"
          aria-hidden="true"
        ></i>
      </div>
      <div class="tw:flex-1 tw:pr-6 tw:py-6">
        <h3
          class="tw:text-lg tw:sm:text-xl tw:leading-snug tw:my-2 tw:font-medium tw:line-clamp-2 tw:group-hover:text-(--color-primary-organization) tw:transition-colors"
        >
          {{ title }}
        </h3>
        <p v-if="summary" class="tw:text-(--color-text-organization) tw:leading-relaxed tw:line-clamp-2 tw:mt-0">
          {{ summary }}
        </p>
        <div class="tw:flex tw:gap-x-4 tw:flex-wrap">
          <p v-if="category" class="tw:text-(--color-text-organization) tw:text-sm tw:my-1">
            Onderwerp: <span class="tw:font-bold">{{ category }}</span>
          </p>
          <p v-if="formattedLastUpdated" class="tw:text-(--color-text-organization) tw:text-sm tw:my-1">
            Laatst bijgewerkt: <span class="tw:font-bold">{{ formattedLastUpdated }}</span>
          </p>
        </div>
      </div>
    </div>
  </a>
</template>

<script setup lang="ts">
import { usePortalCard, type PortalCardProps, PortalCardObjectType } from "@/portal/components/shared/portalCardShared";

defineOptions({ name: "PortalListCard" });

const props = withDefaults(defineProps<PortalCardProps>(), {
  thumbnail: null,
  summary: null,
  showThumbnail: false,
  lastUpdated: null,
  category: null,
});

const { formattedLastUpdated, getImageUrl } = usePortalCard(props);
</script>
