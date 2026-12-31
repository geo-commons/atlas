<template>
  <div>
    <div v-if="!insideOverlay" class="tw-flex tw-items-center tw-gap-3 tw-mx-5 tw-mb-4">
      <button
        ref="backButton"
        v-tippy
        type="button"
        class="iconbutton __normal __outline"
        aria-label="Terug naar overzicht"
        content="Terug naar overzicht"
        @click="back"
      >
        <ArrowLeftIcon aria-hidden="true" />
      </button>
      <h3 class="tw-m-0 tw-text-base">{{ feature.label || feature.title }}</h3>
    </div>

    <table-list fixed-layout>
      <table>
        <tbody>
          <tr v-for="field in feature.detailViewFields" :key="field">
            <td>
              {{ formatRawString(field) }}
            </td>
            <td>
              <RichValue :data-key="field" :data-value="feature.properties[field]" />
            </td>
          </tr>
        </tbody>
      </table>
    </table-list>
  </div>
</template>

<script>
import RichValue from "@/components/RichValue.vue";
import TableList from "@/components/TableList.vue";
import ArrowLeftIcon from "@/assets/icons/arrow-left-icon.svg";
import { formatRawString } from "@/utils/string-helpers";

export default {
  name: "FeatureInfoDetails",
  components: { ArrowLeftIcon, TableList, RichValue },
  props: {
    feature: Object,
    insideOverlay: Boolean,
  },
  emits: ["back"],
  mounted() {
    this.$refs.backButton?.focus();
  },
  methods: {
    formatRawString,
    back() {
      this.$emit("back");
    },
  },
};
</script>

<style scoped>
.table-wrapper td:first-child {
  width: 40%;
  color: var(--color-text-grey);
}

.table-wrapper td:last-child {
  padding-left: 20px;
}

.table-wrapper th,
.table-wrapper td {
  padding: 3px;
  vertical-align: top;
}
</style>
