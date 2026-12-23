<template>
  <div v-if="showWakeLockButton" class="wrapper">
    <button
      v-tippy="{ placement: 'left' }"
      type="button"
      class="iconbutton __inverse"
      :class="{ isActive: keepScreenAwake }"
      :aria-pressed="keepScreenAwake"
      content="Scherm aanhouden"
      aria-label="Scherm aanhouden"
      @click="toggleWakeLock"
    >
      <i class="pi pi-sun" aria-hidden="true"></i>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useToast } from "primevue";
import { onBeforeUnmount, ref } from "vue";
import { isPhoneOrTablet } from "@/utils/helpers";

const showWakeLockButton = isPhoneOrTablet() && Boolean(navigator.wakeLock);
const keepScreenAwake = ref(false);
const toast = useToast();
let wakeLock: WakeLockSentinel | null = null;
let requestingWakeLock = false;

const requestWakeLock = async () => {
  if (!keepScreenAwake.value || requestingWakeLock || document.visibilityState !== "visible") {
    return;
  }
  if (wakeLock && !wakeLock.released) {
    return;
  }

  requestingWakeLock = true;
  let sentinel: WakeLockSentinel;
  try {
    sentinel = await navigator.wakeLock.request("screen");
  } catch {
    if (keepScreenAwake.value && document.visibilityState === "visible") {
      keepScreenAwake.value = false;
      toast.add({ severity: "warn", summary: "Het scherm kan niet worden aangehouden.", life: 5000 });
    }
    return;
  } finally {
    requestingWakeLock = false;
  }

  if (!keepScreenAwake.value || document.visibilityState !== "visible") {
    await sentinel.release();
    return;
  }

  wakeLock = sentinel;
  sentinel.addEventListener(
    "release",
    () => {
      if (wakeLock !== sentinel) {
        return;
      }
      wakeLock = null;
      if (document.visibilityState === "visible") {
        keepScreenAwake.value = false;
      }
    },
    { once: true },
  );
};

const releaseWakeLock = () => {
  const sentinel = wakeLock;
  wakeLock = null;
  return sentinel?.release();
};

const handleVisibilityChange = () => {
  return document.visibilityState === "visible" ? requestWakeLock() : releaseWakeLock();
};

const toggleWakeLock = async () => {
  keepScreenAwake.value = !keepScreenAwake.value;
  return keepScreenAwake.value ? requestWakeLock() : releaseWakeLock();
};

if (showWakeLockButton) {
  document.addEventListener("visibilitychange", handleVisibilityChange);
  onBeforeUnmount(() => {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    keepScreenAwake.value = false;
    return releaseWakeLock();
  });
}
</script>

<style scoped>
.wrapper {
  display: flex;
  flex-direction: column;
  background: white;
  border-radius: var(--radius-normal);
  overflow: hidden;
  box-shadow: var(--shadow-normal);
}

.iconbutton {
  width: var(--width-button-normal);
  height: var(--width-button-normal);
}
</style>
