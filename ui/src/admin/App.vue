<template>
  <div
    class="app admin-app tw-ml-[var(--admin-navigation-width)] tw-flex tw-min-h-dvh tw-w-auto tw-flex-col tw-font-admin tw-text-admin-text tw-transition-[margin-left] tw-duration-200 tw-ease-in-out motion-reduce:tw-transition-none max-[760px]:tw-ml-16 max-[760px]:tw-transition-none [&_h1]:tw-mb-6 [&_h1]:tw-mt-2 [&_h1]:tw-text-[30px] [&_h1]:tw-font-bold [&_h1]:tw-tracking-[-0.6px] [&_h1]:tw-text-admin-text max-[760px]:[&_h1]:tw-text-[26px]"
    :class="$route.path.startsWith('/maps/update/') ? 'tw-h-dvh' : 'tw-h-auto'"
    :style="{ '--admin-navigation-width': isNavigationCollapsed ? '64px' : '248px' }"
  >
    <Toast position="bottom-center" />
    <AppMenu :collapsed="isNavigationCollapsed" @toggle-navigation="isNavigationCollapsed = !isNavigationCollapsed" />
    <main
      class="admin-workspace tw-flex tw-min-w-0 tw-flex-1 tw-flex-col"
      :class="{ 'admin-workspace--map tw-min-h-0 tw-overflow-hidden': $route.path.startsWith('/maps/update/') }"
    >
      <AdminEnvironmentIndicator
        v-if="
          config.application_environment !== 'production' &&
          (!$route.query.admin_env_indicator || $route.query.admin_env_indicator?.toLowerCase() !== 'hide')
        "
      />
      <admin-breadcrumb v-if="$route.meta.menu" />
      <router-view v-if="readyToRenderAdmin"></router-view>
    </main>
  </div>
</template>

<script>
import Cookies from "js-cookie";
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useMediaQuery } from "@vueuse/core";
import AppMenu from "./components/MainMenu.vue";
import AdminBreadcrumb from "./components/AdminBreadcrumb.vue";
import AdminEnvironmentIndicator from "@/admin/components/AdminEnvironmentIndicator.vue";
import { mapState, mapStores } from "pinia";
import { useGlobalStore } from "@/stores";
import "@openvue/openicons/primeicons.css";

export default {
  name: "App",
  components: {
    AdminEnvironmentIndicator,
    AdminBreadcrumb,
    AppMenu,
  },
  setup() {
    const route = useRoute();
    const isCompactViewport = useMediaQuery("(max-width: 760px)");
    const isNavigationCollapsed = ref(isCompactViewport.value);

    watch(isCompactViewport, (isCompact) => {
      isNavigationCollapsed.value = isCompact;
    });
    watch(
      () => route.path,
      () => {
        if (isCompactViewport.value) {
          isNavigationCollapsed.value = true;
        }
      },
    );

    return { isNavigationCollapsed };
  },
  data() {
    return {
      readyToRenderAdmin: false,
    };
  },
  computed: {
    ...mapState(useGlobalStore, ["config", "user"]),
    ...mapStores(useGlobalStore),
  },
  created() {
    this.fetchAccessToken();

    this.fetchInterval = setInterval(
      () => {
        this.fetchAccessToken();
      },
      1000 * 60 * 5,
    ); // every 5 minutes
  },
  unmounted() {
    clearInterval(this.fetchInterval);
  },
  methods: {
    async fetchAccessToken() {
      const response = await fetch("/atlas/api/v1/token", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": Cookies.get("csrftoken"),
        },
      });

      if (!response.ok) {
        this.readyToRenderAdmin = true;
        return false;
      }

      const data = await response.json();

      this.globalStore.setUser({ ...this.user, token: data.token });

      this.readyToRenderAdmin = true;
    },
  },
};
</script>

<style>
@import "../assets/styles/main.css";
@import "vue-advanced-cropper/dist/style.css";

:root {
  --admin-text: #25334b;
  --admin-muted: #64748b;
  --admin-border: #e2e8f0;
  --admin-surface: #f5f7fb;
}

body:has(.admin-app) {
  --color-admin-primary: var(--color-primary);
  --color-admin-primary-hover: color-mix(in srgb, var(--color-primary) 8%, white);
  --color-admin-primary-active: color-mix(in srgb, var(--color-primary) 16%, white);
  --color-backdrop: var(--admin-surface);
  @apply tw-bg-admin-surface;
}

select {
  padding: 0 16px;
  border: 1px solid var(--color-grey-60);
  border-radius: var(--radius-normal);
  font-size: var(--font-size-normal);
  font-weight: var(--font-weight-normal);
}

select.__admin {
  font-family: var(--font-family-admin);
}

.container.__admin {
  @apply tw-mx-auto tw-flex tw-w-full tw-max-w-[1480px] tw-flex-col tw-justify-center tw-px-8 tw-pb-8 tw-font-admin;
  @apply max-[760px]:tw-px-4;
}

.section + .section {
  padding-top: 0;
}

.flexer {
  display: flex;
  justify-content: center;
}

.flexer > *:not(:last-child) {
  margin-right: 12px;
}

.setting {
  width: 100%;
  height: 41px;
  padding: 0 8px 0 16px;
  display: flex;
  gap: 8px;
  align-items: center;
  font-weight: 400;
  border-top: 1px solid var(--color-grey-60);
}

.setting:last-child {
  border-bottom: 1px solid var(--color-grey-60);
}

.setting:hover {
  background: var(--color-admin-primary-hover);
}

.advance-settings-wrapper {
  display: flex;
  gap: 12px;
  flex-direction: column;
}

.edit-field-border {
  border-radius: var(--radius-normal);
  border: 1px solid var(--color-grey-60);
}

.top-menu-container {
  padding: 20px 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.page-title-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding-bottom: 24px;
}

.top-menu-button-container {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.advance-button-wrapper {
  display: flex;
  gap: 12px;
}

.admin-btn-wrapper {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.admin-search-wrapper {
  width: clamp(300px, 35%, 400px);
  height: 48px;
  position: relative;
}

.admin-search-wrapper svg {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 16px;
  margin: auto 0;
  pointer-events: none;
}

.admin-search-wrapper input {
  width: 100%;
  height: 100%;
  padding: 0 0 0 48px;
  border: 1px solid var(--color-grey-60);
  border-radius: var(--radius-normal);
}

@media (max-width: 576px) {
  .page-title-wrapper {
    flex-direction: column;
    align-items: flex-start;
    padding-bottom: 0;
  }

  .admin-search-wrapper {
    width: 100%;
  }

  .top-menu-container {
    gap: 16px;
  }

  .top-menu-button-container {
    flex-direction: column;
    width: 100%;
  }
}

.admin-content-wrapper {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 40px;
}

.first-column-padding {
  padding-left: 12px;
}
</style>
