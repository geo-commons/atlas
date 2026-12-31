<script setup lang="ts">
import { useRoute } from "vue-router";
import UserMenu from "@/components/UserMenu.vue";
import { adminNavigationGroups } from "@/admin/constants/navigation";

const route = useRoute();
</script>

<template>
  <aside
    class="admin-navigation tw-fixed tw-inset-y-0 tw-left-0 tw-z-20 tw-flex tw-w-[var(--admin-navigation-width)] tw-flex-col tw-border-0 tw-border-r tw-border-solid tw-border-r-[#ffffff14] tw-bg-admin-primary tw-text-white"
  >
    <router-link
      to="/"
      class="admin-brand tw-flex tw-min-h-[72px] tw-items-center tw-p-5 tw-text-white tw-no-underline max-[760px]:tw-justify-center max-[760px]:tw-px-2 max-[760px]:tw-py-4"
      aria-label="Atlas beheer dashboard"
      title="Atlas beheer"
    >
      <span class="tw-text-[24px] tw-font-bold tw-tracking-[-0.3px] max-[760px]:tw-text-[18px]">
        Atlas <span class="tw-text-base tw-font-normal tw-tracking-normal max-[760px]:tw-hidden">beheer</span>
      </span>
    </router-link>

    <nav
      class="navigation-links tw-min-h-0 tw-flex-1 tw-overflow-y-auto tw-px-3 tw-pb-5 tw-pt-1 max-[760px]:tw-px-2"
      aria-label="Beheernavigatie"
    >
      <router-link to="/" class="navigation-link" exact-active-class="is-active" title="Dashboard">
        <i class="pi pi-th-large tw-w-[18px] tw-shrink-0 tw-text-center" aria-hidden="true" /><span
          class="navigation-label max-[760px]:tw-sr-only"
          >Dashboard</span
        >
      </router-link>
      <div
        v-for="group in adminNavigationGroups"
        :key="group.label"
        class="navigation-group tw-mt-5 max-[760px]:tw-mt-4 max-[760px]:tw-border-0 max-[760px]:tw-border-t max-[760px]:tw-border-solid max-[760px]:tw-border-t-[#ffffff24] max-[760px]:tw-pt-3"
      >
        <p
          class="navigation-group-label tw-mx-3 tw-mb-2 tw-mt-0 tw-text-xs tw-font-bold tw-uppercase tw-tracking-[0.06em] max-[760px]:tw-sr-only"
        >
          {{ group.label }}
        </p>
        <template v-for="item in group.items" :key="item.path">
          <a
            v-if="item.external"
            :href="item.path"
            target="_blank"
            rel="noopener noreferrer"
            class="navigation-link"
            :title="item.label"
          >
            <i :class="['pi', item.icon, 'tw-w-[18px] tw-shrink-0 tw-text-center']" aria-hidden="true" />
            <span class="navigation-label max-[760px]:tw-sr-only">{{ item.label }}</span>
          </a>
          <router-link
            v-else
            :to="item.path"
            class="navigation-link"
            :class="{ 'is-active': route.path === item.path || route.path.startsWith(`${item.path}/`) }"
            :aria-current="route.path === item.path || route.path.startsWith(`${item.path}/`) ? 'page' : undefined"
            :title="item.label"
          >
            <i :class="['pi', item.icon, 'tw-w-[18px] tw-shrink-0 tw-text-center']" aria-hidden="true" />
            <span class="navigation-label max-[760px]:tw-sr-only">{{ item.label }}</span>
          </router-link>
        </template>
      </div>
    </nav>
    <a
      class="navigation-footer navigation-link !tw-m-3 tw-shrink-0 tw-border tw-border-solid tw-border-[#ffffff30] max-[760px]:!tw-m-2"
      href="/atlas/"
      title="Open de viewer"
    >
      <i class="pi pi-arrow-up-right tw-w-[18px] tw-shrink-0 tw-text-center" aria-hidden="true" /><span
        class="navigation-label max-[760px]:tw-sr-only"
        >Open de viewer</span
      >
    </a>
  </aside>

  <header
    class="admin-topbar tw-flex tw-min-h-[72px] tw-shrink-0 tw-items-center tw-justify-end tw-border-0 tw-border-b tw-border-solid tw-border-admin-border tw-bg-white tw-px-8 tw-py-3 max-[760px]:tw-px-4"
  >
    <UserMenu current-page="beheer" />
  </header>
</template>

<style scoped>
.navigation-links {
  scrollbar-width: thin;
  scrollbar-color: white transparent;
}

/* Shared by the dashboard link, section links and viewer shortcut. */
.navigation-link {
  @apply tw-my-0.5 tw-flex tw-min-h-9 tw-items-center tw-gap-3 tw-rounded-lg tw-px-3 tw-py-[7px] tw-text-sm tw-text-white tw-no-underline;
  @apply hover:tw-bg-[#00000014] hover:tw-text-white;
  @apply max-[760px]:tw-min-h-11 max-[760px]:tw-justify-center;
}

.admin-navigation a:focus-visible {
  @apply tw-outline tw-outline-2 tw-outline-offset-2 tw-outline-white;
}

.navigation-link.is-active {
  @apply tw-bg-white tw-font-bold tw-text-admin-primary;
}

.admin-topbar :deep(.user-menu > .p-button) {
  @apply !tw-text-admin-text;
}
</style>
