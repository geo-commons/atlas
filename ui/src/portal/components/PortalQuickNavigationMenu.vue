<template>
  <div>
    <h2 class="tw:text-2xl tw:mb-6 tw:mt-2">Direct naar</h2>
    <ul class="tw:space-y-2">
      <li v-for="link in visibleLinks" :key="link.href">
        <a
          :href="link.href"
          :target="link.external ? '_blank' : undefined"
          :rel="link.external ? 'noopener noreferrer' : undefined"
          :class="[
            'tw:w-full tw:flex tw:items-center tw:gap-3 tw:px-4 tw:py-3 tw:rounded-xl tw:transition-colors tw:group tw:text-left tw:no-underline',
            isLinkActive(link)
              ? 'tw:bg-gray-50 tw:focus-visible:bg-gray-50 tw:focus-visible:outline-hidden tw:focus-visible:ring-2 tw:focus-visible:ring-(--color-primary-organization) tw:focus-visible:ring-offset-2'
              : 'tw:hover:bg-gray-50 tw:focus-visible:bg-gray-50 tw:focus-visible:outline-hidden tw:focus-visible:ring-2 tw:focus-visible:ring-(--color-primary-organization) tw:focus-visible:ring-offset-2',
          ]"
        >
          <i
            :class="[
              'pi',
              link.icon,
              'tw:text-lg tw:transition-colors',
              isLinkActive(link)
                ? 'tw:text-(--color-primary-organization)'
                : 'tw:text-(--color-text-organization) tw:group-hover:text-(--color-primary-organization)',
            ]"
            aria-hidden="true"
          ></i>
          <span
            :class="[
              'tw:font-medium',
              isLinkActive(link)
                ? 'tw:text-(--color-title-organization)'
                : 'tw:text-(--color-text-organization) tw:group-hover:text-(--color-title-organization)',
            ]"
            >{{ link.label }}</span
          >
        </a>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useGlobalStore, DEFAULT_PORTAL_AVAILABLE_LINKS } from "@/stores";
import { PORTAL_QUICK_NAV_LINKS } from "./shared/portalQuickNavigationLinks";
import { isPortalLinkActive } from "./shared/portalUtils";
import type { PortalQuickNavLink } from "./shared/portalQuickNavigationLinks";

defineOptions({ name: "PortalQuickNavigationMenu" });

const route = useRoute();
const globalStore = useGlobalStore();
const isLinkActive = (link: PortalQuickNavLink): boolean => isPortalLinkActive(route?.path, link);

const visibleLinks = computed<PortalQuickNavLink[]>(() => {
  const links = globalStore.portalAvailableLinks ?? DEFAULT_PORTAL_AVAILABLE_LINKS;
  return PORTAL_QUICK_NAV_LINKS.filter((link) => {
    if (link.showInQuickMenu === false) return false;
    if (link.showKey === null) return true;
    return links[link.showKey];
  });
});
</script>
