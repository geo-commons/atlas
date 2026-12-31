<template>
  <button
    v-tippy="{ placement: 'bottom' }"
    class="iconbutton tw-relative tw-w-[var(--width-button-large)] tw-border-0 tw-border-r tw-border-solid tw-border-r-[var(--color-grey-50)]"
    :class="{ isActive: showDataPanel }"
    type="button"
    :content="showDataPanel ? 'Verberg data' : 'Toon data'"
    :aria-label="showDataPanel ? 'Verberg data' : 'Toon data'"
    data-testid="toggle-data-panel"
    @click="toggleDataPanel"
  >
    <FormIcon />
  </button>
  <transition name="fade">
    <div
      v-if="activeFilters > 0"
      class="counter tw-pointer-events-none tw-absolute tw-left-[30px] tw-top-[2px] tw-z-[1] !tw-h-[18px]"
    >
      {{ activeFilters }}
    </div>
  </transition>
</template>

<script>
import FormIcon from "../assets/icons/form-icon.svg";
import { useMapStore } from "@/stores/map_store";

export default {
  name: "DataPanelButton",
  components: {
    FormIcon,
  },
  props: {
    showDataPanel: Boolean,
    mapId: String,
  },
  emits: ["show-data-panel"],
  data() {
    return {
      store: null,
    };
  },
  computed: {
    activeFilters() {
      return this.store.getActiveLayersWithFilterCount;
    },
  },
  created() {
    this.store = useMapStore(this.mapId);
  },
  methods: {
    toggleDataPanel() {
      this.$emit("show-data-panel");
    },
  },
};
</script>
