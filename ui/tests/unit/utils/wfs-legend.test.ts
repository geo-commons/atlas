import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getDefaultWfsLegendSymbols, getGeoStylerLegend } from "@/utils/wfs-legend";
import { EWfsGeometryType } from "@/utils/wfs-describe-feature-type";
import { getWfsClientStyle } from "@/utils/wfs-style";

const previewUrl = "data:image/png;base64,test";
const { getRuleIcon } = vi.hoisted(() => ({ getRuleIcon: vi.fn() }));

vi.mock("geostyler-legend", () => ({
  LegendRenderer: class {
    getRuleIcon = getRuleIcon;
  },
}));

beforeEach(() => {
  getRuleIcon.mockReset().mockResolvedValue(previewUrl);
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("returns no legend for missing styles or rules with no visible symbolizers", async () => {
  expect(await getGeoStylerLegend(null)).toEqual([]);
  expect(await getGeoStylerLegend({ rules: "invalid" })).toEqual([]);
  const style = {
    name: "Hidden features",
    rules: [{ name: "Hidden", symbolizers: [{ kind: "Mark", wellKnownName: "circle", visibility: false }] }],
  };
  expect(await getGeoStylerLegend(style)).toEqual([]);
  expect(getRuleIcon).not.toHaveBeenCalled();
});

it("only makes rules with a fully supported standalone filter clickable", async () => {
  const symbolizers = [{ kind: "Mark", wellKnownName: "hexagon", color: "#d66209" }];
  const filter = ["==", "categorie", "Verdwenen molens"];
  const style = getWfsClientStyle({
    default: {
      rules: [
        { name: "Verdwenen molens", filter, symbolizers },
        { name: "Zonder filter", symbolizers },
        { name: "Overige molens", elseRule: true, filter, symbolizers },
        { name: "Onbekende expressie", filter: ["&&", filter, [">", "hoogte", { name: "property" }]], symbolizers },
      ],
    },
  });

  const entries = await getGeoStylerLegend(style);

  expect(entries.map(({ label, filter }) => ({ label, filter }))).toEqual([
    { label: "Verdwenen molens", filter },
    { label: "Zonder filter", filter: null },
    { label: "Overige molens", filter: null },
    { label: "Onbekende expressie", filter: null },
  ]);
  expect(getRuleIcon).toHaveBeenNthCalledWith(1, { name: "Verdwenen molens", symbolizers });
  expect(entries[0].symbols).toEqual([{ url: previewUrl, alt: "" }]);
});

it("keeps the label and filter if the symbol cannot be drawn", async () => {
  getRuleIcon.mockRejectedValue(new Error("Broken symbol"));
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const filter = ["==", "type", "weidemolen"];

  const entries = await getGeoStylerLegend({
    rules: [{ name: "Weidemolens", filter, symbolizers: [{ kind: "Icon", image: "invalid" }] }],
  });

  expect(entries).toEqual([{ label: "Weidemolens", filter, symbols: [] }]);
});

const point = { name: "Punt", symbolizer: { kind: "Mark", wellKnownName: "circle", color: "#0000ff", radius: 10 } };
const line = { name: "Lijn", symbolizer: { kind: "Line", color: "#0000ff", width: 3 } };
const polygon = {
  name: "Vlak",
  symbolizer: { kind: "Fill", color: "#0000ff", fillOpacity: 0.1, outlineColor: "#0000ff", outlineWidth: 3 },
};

it.each([
  { types: [EWfsGeometryType.Point], expected: [point] },
  { types: [EWfsGeometryType.Line], expected: [line] },
  { types: [EWfsGeometryType.Polygon], expected: [polygon] },
  { types: [], expected: [point, line, polygon] },
])("renders the shared WFS default styles for $types", async ({ types, expected }) => {
  const symbols = await getDefaultWfsLegendSymbols(types);

  expect(symbols).toEqual(expected.map(({ name }) => ({ url: previewUrl, alt: name })));
  expect(getRuleIcon.mock.calls.flat()).toEqual(
    expected.map(({ name, symbolizer }) => ({ name, symbolizers: [symbolizer] })),
  );
});
