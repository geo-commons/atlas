import { EPanelFilterOperator, type IPanelFilterValue } from "@/types/mapStore";

interface IFacetFeature {
  properties: Record<string, unknown>;
}

/**
 * Collect the first 100 distinct, non-empty values and sort them as listbox labels.
 *
 * @param features - Features returned by the layer's WFS service.
 * @param facet - Property used for this group of filter options.
 * @returns Sorted string values, including numeric zero.
 */
export const getFacetOptions = (features: IFacetFeature[], facet: string): string[] => {
  const options = new Set<string>();
  for (const feature of features) {
    const value = feature.properties[facet];
    if (value == null || value === "") continue;
    options.add(String(value));
    if (options.size === 100) break;
  }
  return [...options].sort();
};

/**
 * Match equality filters from the data panel to the string values used by the listbox.
 *
 * @param filter - Current filter for this property, if any.
 * @returns Selected values, or an empty list for other filter operators.
 */
export const getFacetSelection = (filter?: IPanelFilterValue): string[] =>
  filter?.operator === EPanelFilterOperator.Equals ? filter.values.map(String) : [];
