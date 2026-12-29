import { toContext } from "ol/render";
import type { Geometry } from "ol/geom";
import { afterEach, expect, it, vi } from "vitest";
import { getDefaultWfsLegendSymbols, getGeoStylerLegendRules } from "@/utils/wfs-legend";
import { EWfsGeometryType } from "@/utils/wfs-describe-feature-type";
import { DEFAULT_WFS_STYLE, getWfsClientStyle } from "@/utils/wfs-style";

vi.mock("ol/render", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ol/render")>()),
  toContext: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

it("returns no legend for missing styles or rules with no visible symbolizers", () => {
  expect(getGeoStylerLegendRules(null)).toEqual([]);
  expect(getGeoStylerLegendRules({ rules: "invalid" })).toEqual([]);
  const style = {
    name: "Hidden features",
    rules: [{ name: "Hidden", symbolizers: [{ kind: "Mark", wellKnownName: "circle", visibility: false }] }],
  };
  expect(getGeoStylerLegendRules(style)).toEqual([]);
});

it("only makes rules with a fully supported standalone filter clickable", () => {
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

  expect(getGeoStylerLegendRules(style).map(({ label, filter }) => ({ label, filter }))).toEqual([
    { label: "Verdwenen molens", filter },
    { label: "Zonder filter", filter: null },
    { label: "Overige molens", filter: null },
    { label: "Onbekende expressie", filter: null },
  ]);
});

it.each([
  { types: [EWfsGeometryType.Point], expected: ["Point"] },
  { types: [EWfsGeometryType.Line], expected: ["LineString"] },
  { types: [EWfsGeometryType.Polygon], expected: ["Polygon"] },
  { types: [], expected: ["Point", "LineString", "Polygon"] },
])("draws the shared WFS style for the legend geometries $expected", ({ types, expected }) => {
  const setStyle = vi.fn();
  const drawGeometry = vi.fn<(geometry: Geometry) => void>();
  const mockedRenderer = { setStyle, drawGeometry } as unknown as ReturnType<typeof toContext>;
  vi.mocked(toContext).mockReturnValue(mockedRenderer);
  const url = "data:image/png;base64,test";
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => ({}), toDataURL: () => url }),
  });

  const symbols = getDefaultWfsLegendSymbols(types);

  expect(symbols.map((symbol) => symbol.url)).toEqual(expected.map(() => url));
  expect(setStyle.mock.calls.flat()).toEqual(expected.flatMap(() => DEFAULT_WFS_STYLE));
  expect(drawGeometry.mock.calls.map(([geometry]) => geometry.getType())).toEqual(
    expected.flatMap((type) => [type, type]),
  );
});
