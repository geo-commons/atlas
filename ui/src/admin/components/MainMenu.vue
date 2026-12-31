<script setup lang="ts">
import { useRoute } from "vue-router";
import Button from "openvue/button";
import { directive as vTippy, type TippyOptions } from "vue-tippy";
import UserMenu from "@/components/UserMenu.vue";
import { adminNavigationGroups } from "@/admin/constants/navigation";

const props = defineProps<{ collapsed: boolean }>();
const emit = defineEmits<{ (event: "toggle-navigation"): void }>();
const route = useRoute();

const getNavigationTooltip = (label: string): TippyOptions => ({
  content: props.collapsed ? label : "",
  placement: "right",
  delay: [200, 0],
  duration: [120, 80],
  interactive: false,
  touch: false,
  onBeforeUpdate: (instance) => {
    if (!props.collapsed) {
      instance.hide();
    }
  },
});
</script>

<template>
  <button
    v-if="!props.collapsed"
    type="button"
    aria-label="Navigatie sluiten"
    class="tw-fixed tw-inset-0 tw-z-10 tw-border-0 tw-bg-black/20 min-[761px]:tw-hidden"
    @click="emit('toggle-navigation')"
  />
  <aside
    class="admin-navigation tw-fixed tw-inset-y-0 tw-left-0 tw-z-20 tw-flex tw-w-[var(--admin-navigation-width)] tw-flex-col tw-overflow-hidden tw-transition-[width] tw-duration-200 tw-ease-in-out motion-reduce:tw-transition-none tw-border-0 tw-border-r tw-border-solid tw-border-admin-border tw-bg-white tw-text-admin-text"
    :class="{ 'is-collapsed': props.collapsed }"
    @keydown.esc="!props.collapsed && emit('toggle-navigation')"
  >
    <div
      class="tw-flex tw-min-h-[72px] tw-items-center tw-gap-2"
      :class="props.collapsed ? 'tw-justify-center tw-px-2' : 'tw-justify-between tw-px-4'"
    >
      <router-link
        v-if="!props.collapsed"
        to="/"
        class="admin-brand tw-min-w-0 tw-overflow-hidden tw-whitespace-nowrap tw-text-admin-text tw-no-underline"
        aria-label="Atlas beheer dashboard"
        title="Atlas beheer"
      >
        <span class="tw-text-[24px] tw-font-bold tw-tracking-[-0.3px]">
          Atlas <span class="tw-text-base tw-font-normal tw-tracking-normal tw-text-admin-muted">beheer</span>
        </span>
      </router-link>
      <Button
        v-tippy="getNavigationTooltip(props.collapsed ? 'Navigatie uitklappen' : 'Navigatie inklappen')"
        type="button"
        variant="text"
        severity="secondary"
        :icon="props.collapsed ? 'pi pi-angle-double-right' : 'pi pi-angle-double-left'"
        :aria-label="props.collapsed ? 'Navigatie uitklappen' : 'Navigatie inklappen'"
        :aria-expanded="!props.collapsed"
        aria-controls="admin-navigation-links"
        class="tw-shrink-0"
        @click="emit('toggle-navigation')"
      />
    </div>

    <nav
      id="admin-navigation-links"
      class="navigation-links tw-min-h-0 tw-flex-1 tw-overflow-x-hidden tw-overflow-y-auto tw-pb-5 tw-pt-1"
      :class="props.collapsed ? 'tw-px-2' : 'tw-px-3'"
      aria-label="Beheernavigatie"
    >
      <router-link
        v-tippy="getNavigationTooltip('Dashboard')"
        to="/"
        class="navigation-link"
        exact-active-class="is-active"
      >
        <i class="pi pi-th-large tw-w-[18px] tw-shrink-0 tw-text-center" aria-hidden="true" /><span
          class="navigation-label"
          :class="{ 'tw-sr-only': props.collapsed }"
          >Dashboard</span
        >
      </router-link>
      <div
        v-for="group in adminNavigationGroups"
        :key="group.label"
        class="navigation-group"
        :class="
          props.collapsed ? 'tw-mt-4 tw-border-0 tw-border-t tw-border-solid tw-border-admin-border tw-pt-3' : 'tw-mt-5'
        "
      >
        <p
          class="navigation-group-label tw-mx-3 tw-mb-2 tw-mt-0 tw-text-xs tw-font-bold tw-uppercase tw-tracking-[0.06em] tw-text-admin-muted"
          :class="{ 'tw-sr-only': props.collapsed }"
        >
          {{ group.label }}
        </p>
        <template v-for="item in group.items" :key="item.path">
          <a
            v-if="item.external"
            v-tippy="getNavigationTooltip(item.label)"
            :href="item.path"
            target="_blank"
            rel="noopener noreferrer"
            class="navigation-link"
          >
            <i :class="['pi', item.icon, 'tw-w-[18px] tw-shrink-0 tw-text-center']" aria-hidden="true" />
            <span class="navigation-label" :class="{ 'tw-sr-only': props.collapsed }">{{ item.label }}</span>
          </a>
          <router-link
            v-else
            v-tippy="getNavigationTooltip(item.label)"
            :to="item.path"
            class="navigation-link"
            :class="{ 'is-active': route.path === item.path || route.path.startsWith(`${item.path}/`) }"
            :aria-current="route.path === item.path || route.path.startsWith(`${item.path}/`) ? 'page' : undefined"
          >
            <i :class="['pi', item.icon, 'tw-w-[18px] tw-shrink-0 tw-text-center']" aria-hidden="true" />
            <span class="navigation-label" :class="{ 'tw-sr-only': props.collapsed }">{{ item.label }}</span>
          </router-link>
        </template>
      </div>
    </nav>
    <a
      v-tippy="getNavigationTooltip('Open de viewer')"
      class="navigation-footer navigation-link tw-shrink-0 tw-border tw-border-solid tw-border-admin-border"
      :class="props.collapsed ? '!tw-m-2' : '!tw-m-3'"
      href="/atlas/"
    >
      <i class="pi pi-arrow-up-right tw-w-[18px] tw-shrink-0 tw-text-center" aria-hidden="true" /><span
        class="navigation-label"
        :class="{ 'tw-sr-only': props.collapsed }"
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
  scrollbar-color: var(--admin-muted) transparent;
}

/* Shared by the dashboard link, section links and viewer shortcut. */
.navigation-link {
  @apply tw-my-0.5 tw-flex tw-min-h-9 tw-items-center tw-gap-3 tw-rounded-lg tw-px-3 tw-py-[7px] tw-whitespace-nowrap tw-text-sm tw-text-admin-text tw-no-underline;
  @apply hover:tw-bg-admin-surface hover:tw-text-admin-text;
  @apply max-[760px]:tw-min-h-11;
}

.admin-navigation.is-collapsed .navigation-link {
  @apply tw-min-h-11 tw-px-[15px];
}

.navigation-link > i {
  @apply tw-text-admin-muted;
}

.navigation-link.is-active > i {
  @apply tw-text-inherit;
}

.admin-navigation a:focus-visible {
  @apply tw-outline tw-outline-2 tw-outline-offset-2 tw-outline-admin-primary;
}

.navigation-link.is-active {
  @apply tw-bg-admin-primary-hover tw-font-bold tw-text-admin-primary;
}

.admin-topbar :deep(.user-menu > .p-button) {
  @apply !tw-text-admin-text;
}
</style>
