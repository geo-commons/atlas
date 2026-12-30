import { EPanelFilterOperator, type IPanelFilterValue } from "@/types/mapStore";

interface IFacetFeature {
  properties: Record<string, unknown>;
}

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

export const getFacetSelection = (filter?: IPanelFilterValue): string[] =>
  filter?.operator === EPanelFilterOperator.Equals ? filter.values.map(String) : [];
