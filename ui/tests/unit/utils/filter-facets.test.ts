import { describe, expect, it } from "vitest";
import { EPanelFilterOperator } from "@/types/mapStore";
import { getFacetOptions, getFacetSelection } from "@/utils/filter-facets";

describe("filter facets", () => {
  it("matches numeric selections to sorted, unique options including zero", () => {
    const features = [2024, null, "", 0, "2024", undefined].map((year) => ({ properties: { year } }));
    const options = getFacetOptions(features, "year");

    expect(options).toEqual(["0", "2024"]);
    expect(getFacetSelection({ operator: EPanelFilterOperator.Equals, values: [0, 2024] })).toEqual(options);
  });

  it("only selects options for equality filters", () => {
    expect(getFacetSelection()).toEqual([]);
    expect(getFacetSelection({ operator: EPanelFilterOperator.GreaterThan, values: [2024] })).toEqual([]);
  });

  it("limits options to the first 100 distinct values", () => {
    const features = Array.from({ length: 202 }, (_, index) => ({ properties: { id: Math.floor(index / 2) } }));
    const options = getFacetOptions(features, "id");
    expect(options).toHaveLength(100);
    expect(options).not.toContain("100");
  });
});
