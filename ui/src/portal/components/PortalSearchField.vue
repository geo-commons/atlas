<template>
  <div>
    <div class="tw:relative">
      <i
        class="pi pi-search tw:absolute tw:left-4 tw:top-1/2 tw:-translate-y-1/2 tw:text-lg tw:text-gray-400"
        aria-hidden="true"
      ></i>
      <input
        :value="searchQuery"
        type="search"
        :placeholder="placeholder"
        class="tw:w-full tw:pl-12 tw:pr-4 tw:py-3.5 tw:border! tw:border-solid! tw:border-gray-300! tw:rounded-xl tw:focus:outline-hidden tw:focus:ring-2 tw:focus:ring-(--color-primary-organization) tw:focus:border-(--color-primary-organization)! tw:text-base tw:bg-white"
        @keyup="(e) => setSearchQuery(e)"
        @keydown.enter="onSearch"
      />
    </div>
    <button
      class="tw:mt-5 tw:px-8 tw:py-3 tw:rounded-xl tw:bg-(--color-primary-organization) tw:hover:opacity-90 tw:text-white tw:font-medium tw:transition-colors tw:focus-visible:outline-hidden tw:focus-visible:ring-2 tw:focus-visible:ring-(--color-primary-organization) tw:focus-visible:ring-offset-2"
      aria-label="Zoeken"
      @click="onSearch"
    >
      Zoeken
    </button>
  </div>
</template>

<script>
export default {
  name: "PortalSearchField",
  props: {
    initialSearchQuery: { default: "", type: String },
    placeholder: {
      default: "Zoek naar metadatasets, kaarten en tabellen...",
      type: String,
    },
  },
  emits: ["on-search"],
  data() {
    return {
      searchQuery: "",
    };
  },
  watch: {
    initialSearchQuery(value) {
      this.searchQuery = value;
    },
  },
  created() {
    this.searchQuery = this.initialSearchQuery;
  },
  methods: {
    setSearchQuery(e) {
      e.preventDefault();
      this.searchQuery = e.target.value;
    },
    onSearch() {
      if (!this.searchQuery) {
        this.$emit("on-search", "");
        return;
      }

      this.$emit("on-search", this.searchQuery);
    },
  },
};
</script>
