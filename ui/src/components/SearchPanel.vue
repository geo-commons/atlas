<template>
  <div class="tw-w-[var(--width-detail)] tw-max-w-full">
    <SearchForm
      hide-search-button
      :has-visible-layers="hasVisibleDataLayers"
      :features="features"
      :map-id="mapId"
      :show-data-panel="showDataPanel"
      @show-data-panel="emit('toggle-data-panel')"
    >
      <AutoComplete
        ref="autocomplete"
        :model-value="query"
        :suggestions="suggestions"
        :input-id="inputId"
        :placeholder="searchLabel"
        :aria-label="searchLabel"
        :pt="autocompleteAttributes"
        :empty-search-message="isLoading ? 'Zoeken…' : isOpen ? emptyMessage : ' '"
        search-message="Aantal suggesties: {0}."
        option-label="label"
        class="tw-group/address-search tw-min-w-0 tw-flex-1"
        auto-option-focus
        dropdown
        dropdown-mode="current"
        show-clear
        @update:model-value="updateQuery"
        @complete="completeSearch"
        @option-select="navigateToSuggestion"
        @blur="cancelSearch"
        @before-show="isOpen = true"
        @before-hide="isOpen = false"
        @keydown.down="openSuggestions"
        @keydown.enter.stop
        @keydown.esc="cancelSearch"
        @keydown.tab.capture="dismissSuggestions"
      >
        <template #dropdownicon>
          <i class="pi pi-search" aria-hidden="true"></i>
        </template>
        <template #clearicon>
          <button
            class="clear-search tw-absolute tw-end-[48px] tw-top-0 tw-grid tw-h-full tw-w-[36px] tw-place-items-center tw-bg-transparent"
            :class="controlFocusClass"
            type="button"
            aria-label="Wis zoekopdracht"
            @click.stop="clearSearch"
          >
            <i class="pi pi-times-circle" aria-hidden="true"></i>
          </button>
        </template>
      </AutoComplete>
    </SearchForm>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, useTemplateRef, watch } from "vue";
import AutoComplete, { type AutoCompleteCompleteEvent, type AutoCompleteOptionSelectEvent } from "openvue/autocomplete";
import SearchForm from "./SearchForm.vue";
import { useGlobalStore } from "@/stores";
import type { IPosition } from "@/types/map";
import { EPSG28992Bounds } from "@/utils/projections";

type RdCoordinates = [x: number, y: number];

interface ISearchSuggestion {
  label: string;
  coordinates: RdCoordinates;
}

interface IPdokResult {
  weergavenaam: string;
  centroide_rd?: string;
}

interface IPdokResponse {
  response: { docs: IPdokResult[] };
}

const props = defineProps<{
  position: IPosition;
  mapId: string;
  hasVisibleDataLayers?: boolean;
  features: { datapanel?: boolean };
  showDataPanel?: boolean;
}>();

const emit = defineEmits<{
  "toggle-data-panel": [];
  "set-position": [position: IPosition];
}>();

const searchLabel = "Zoek adres, perceel of coördinaten";
const noResultsMessage = "Geen suggesties gevonden.";
const suggestEndpoint = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/suggest";
const controlFocusClass =
  "focus-visible:![outline:2px_solid_var(--color-primary)] focus-visible:!tw-outline-offset-[-2px]";
const globalStore = useGlobalStore();
/** Displays the stored search title, falling back to the stored coordinates or an empty field. */
const query = computed<string>(() => globalStore.searchQuery?.title || globalStore.searchQuery?.coordinates || "");
const suggestions = ref<ISearchSuggestion[]>([]);
const emptyMessage = ref(noResultsMessage);
const autocomplete = useTemplateRef<{ hide: () => void; show: () => void }>("autocomplete");
const inputId = useId();
const listId = `${inputId}-suggestions`;
const searchButtonId = `${inputId}-search-button`;
const isOpen = ref(false);
const isLoading = ref(false);
let activePdokRequest: AbortController | undefined;
let allowInputCompletion = false;

/**
 * Supplies the styling and accessibility attributes for the OpenVue elements.
 *
 * @remarks OpenVue 1.2 defaults to the popup wrapper as the `aria-controls` target. Use the actual listbox.
 */
const autocompleteAttributes = computed(() => ({
  pcInputText: {
    root: {
      class: [
        "tw-min-w-0 !tw-w-full !tw-rounded-none !tw-border-0 !tw-pl-[16px] tw-text-ellipsis",
        "group-has-[.clear-search]/address-search:!tw-pe-[36px]",
        controlFocusClass,
      ],
      "aria-controls": isOpen.value ? listId : undefined,
    },
  },
  overlay: "tw-max-w-[calc(100vw-2*var(--padding-screen))]",
  list: { id: listId, "aria-label": "Zoeksuggesties" },
  option: {
    class: [
      "!tw-whitespace-normal [overflow-wrap:anywhere]",
      "data-[p-focused=true]:[outline:2px_solid_var(--color-primary)] data-[p-focused=true]:tw-outline-offset-[-2px]",
    ],
  },
  dropdown: {
    class: ["tw-shrink-0 !tw-w-[48px] !tw-border-0 !tw-bg-white !tw-text-[var(--color-primary)]", controlFocusClass],
    id: searchButtonId,
    "aria-label": "Zoek",
    "aria-controls": isOpen.value ? listId : undefined,
    disabled: !query.value.trim(),
  },
  // OpenVue announces this message in its live region.
  emptyMessage: { "aria-hidden": true },
  hiddenSelectedMessage: { "aria-hidden": true },
}));

/** Invalidates queued completions from typing and aborts the current PDOK request. */
const cancelSearch = () => {
  allowInputCompletion = false;
  activePdokRequest?.abort();
  activePdokRequest = undefined;
  isLoading.value = false;
};

/**
 * Opens the closed suggestion list on Arrow Down. Reuses available suggestions or starts a lookup.
 *
 * @param event - The keyboard event from the focused combobox input.
 */
const openSuggestions = (event: KeyboardEvent) => {
  if (
    event.target instanceof HTMLInputElement &&
    event.target.id === inputId &&
    !event.defaultPrevented &&
    !event.isComposing &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !isOpen.value &&
    query.value.trim()
  ) {
    event.preventDefault();
    if (suggestions.value.length) {
      autocomplete.value?.show();
    } else if (!activePdokRequest || activePdokRequest.signal.aborted) {
      document.getElementById(searchButtonId)?.click();
    }
  }
};

/**
 * Closes the suggestion list on Tab and lets the browser move focus.
 *
 * @remarks OpenVue would otherwise select the highlighted suggestion on Tab.
 * @param event - The Tab key event captured before OpenVue handles it.
 */
const dismissSuggestions = (event: KeyboardEvent) => {
  if (event.target instanceof HTMLElement && event.target.id === inputId && isOpen.value) {
    event.stopPropagation();
    autocomplete.value?.hide();
  }
};

watch(
  query,
  /** Resets suggestions as soon as the displayed query changes, including changes made by the map. */
  () => {
    cancelSearch();
    if (suggestions.value.length) {
      suggestions.value = [];
    }
  },
  { flush: "sync" },
);
onBeforeUnmount(cancelSearch);

/**
 * Stores typed text and enables suggestions for it. Clearing the text also removes the map marker.
 *
 * @param value - The text or suggestion object emitted by OpenVue. Selection is handled by `navigateToSuggestion`.
 */
const updateQuery = (value: string | ISearchSuggestion) => {
  if (typeof value !== "string") {
    return;
  }

  globalStore.setSearchQuery({ title: value });
  allowInputCompletion = true;
  emptyMessage.value = noResultsMessage;
  isLoading.value = Boolean(value.trim());
  if (!value.trim()) {
    autocomplete.value?.hide();
  }
  if (!value) {
    emit("set-position", { ...props.position, marker: null });
  }
};

/** Clears the query and its marker, then restores focus to the search field. */
const clearSearch = () => {
  updateQuery("");
  document.getElementById(inputId)?.focus();
};

/**
 * Parses a pair of RD coordinates separated by a comma or semicolon, with optional parentheses.
 *
 * @param input - The text entered in the search field.
 * @returns The parsed coordinates, or `null` for another search format.
 */
const parseRdCoordinates = (input: string): RdCoordinates | null => {
  const coordinatePair = /^\(?\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*\)?$/.exec(input.trim());
  return coordinatePair ? [Number(coordinatePair[1]), Number(coordinatePair[2])] : null;
};

/**
 * Shows a suggestion for coordinates within the supported RD bounds, or a message when they are out of range.
 *
 * @param coordinates - The parsed RD coordinate pair.
 */
const showCoordinateSuggestion = (coordinates: RdCoordinates) => {
  const [x, y] = coordinates;
  const { minX, maxX, minY, maxY } = EPSG28992Bounds;

  if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
    suggestions.value = [{ label: `${x}, ${y}`, coordinates }];
    return;
  }

  emptyMessage.value = "De ingevoerde coördinaten liggen buiten het beschikbare bereik.";
  suggestions.value = [];
};

/**
 * Builds the PDOK suggestion URL with the configured municipality filter.
 *
 * @remarks A cadastral code pattern such as `PMR00` selects the cadastral data source.
 * @param input - The address or cadastral search text.
 * @returns The URL with the selected source, municipality filter, and search text.
 */
const buildPdokSuggestionUrl = (input: string): string => {
  const hasCadastralCodePattern = /[a-z]{3}\d{2}/i.test(input);
  const source = hasCadastralCodePattern ? "DKK" : "BAG";
  const municipalityField = hasCadastralCodePattern ? "kadastrale_gemeentenaam" : "gemeentenaam";
  const municipality = hasCadastralCodePattern
    ? globalStore.config?.suggest_municipalities_brk
    : globalStore.config?.suggest_municipalities_bag;
  const filters = [`fq=bron:${source}`];
  if (municipality) {
    const encodedMunicipality = encodeURIComponent(municipality);
    const municipalityFilter = municipality.includes(",") ? `(${encodedMunicipality})` : encodedMunicipality;
    filters.push(`fq=${municipalityField}:${municipalityFilter}`);
  }

  return `${suggestEndpoint}?${filters.join("&")}&fl=weergavenaam,centroide_rd&q=${encodeURIComponent(input)}`;
};

/**
 * Converts PDOK results with an RD point into suggestions that can be selected on the map.
 *
 * @param results - The PDOK documents containing labels and optional points.
 * @returns The suggestions with usable RD coordinates.
 */
const parsePdokSuggestions = (results: IPdokResult[]): ISearchSuggestion[] =>
  results.flatMap<ISearchSuggestion>(
    /** Reads the RD coordinates from the point returned for one PDOK result. */
    ({ weergavenaam, centroide_rd }) => {
      const point = /^POINT\((-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\)$/.exec(centroide_rd ?? "");
      return point ? [{ label: weergavenaam, coordinates: [Number(point[1]), Number(point[2])] }] : [];
    },
  );

/**
 * Loads PDOK suggestions and updates the list or its error message while the request is active.
 *
 * @param input - The address or cadastral search text.
 */
const loadPdokSuggestions = async (input: string) => {
  const controller = new AbortController();
  activePdokRequest = controller;
  isLoading.value = true;
  try {
    const response = await fetch(buildPdokSuggestionUrl(input), { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Could not load address suggestions (${response.status})`);
    }
    const data: IPdokResponse = await response.json();
    if (controller.signal.aborted) {
      return;
    }
    emptyMessage.value = noResultsMessage;
    suggestions.value = parsePdokSuggestions(data.response.docs);
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error(error);
      emptyMessage.value = "Zoeken mislukt. Controleer de verbinding en probeer het opnieuw.";
      suggestions.value = [];
    }
  } finally {
    if (activePdokRequest === controller) {
      activePdokRequest = undefined;
      isLoading.value = false;
    }
  }
};

/**
 * Completes the current search using local RD coordinates or PDOK suggestions.
 *
 * @remarks Aborts the previous PDOK request before completing another search.
 * @param event - The OpenVue completion event containing the query and the event that triggered it.
 */
const completeSearch = async ({ query: input, originalEvent }: AutoCompleteCompleteEvent) => {
  if (!input.trim() || input !== query.value || (originalEvent.type === "input" && !allowInputCompletion)) {
    return;
  }

  activePdokRequest?.abort();
  const coordinates = parseRdCoordinates(input);
  if (coordinates) {
    showCoordinateSuggestion(coordinates);
    isLoading.value = false;
    return;
  }

  await loadPdokSuggestions(input);
};

/**
 * Stores the selected label and centers the map and marker on the suggestion at zoom level 19.
 *
 * @param event - The OpenVue selection event containing the chosen suggestion.
 */
const navigateToSuggestion = ({ value }: AutoCompleteOptionSelectEvent) => {
  const suggestion: ISearchSuggestion = value;
  globalStore.setSearchQuery({ title: suggestion.label });
  emit("set-position", {
    ...props.position,
    marker: suggestion.coordinates,
    center: suggestion.coordinates,
    zoom: 19,
    flyTo: true,
  });
};
</script>
