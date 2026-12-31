import { LegendRenderer } from "geostyler-legend";
import OpenLayersParser from "geostyler-openlayers-parser";
import type { GeoStylerLegendFilter } from "@/types/mapStore";
import { isGeoStylerLegendFilter } from "@/utils/layer-filter-wfs";
import { EWfsGeometryType } from "@/utils/wfs-describe-feature-type";
import { DEFAULT_WFS_STYLES_BY_GEOMETRY } from "@/utils/wfs-style";

type GeoStylerStyle = Parameters<OpenLayersParser["writeStyle"]>[0];
type GeoStylerPreviewRule = Pick<GeoStylerStyle["rules"][number], "name" | "symbolizers">;

interface ILegendSymbol {
  url: string;
  alt: string;
}

export interface IWfsLegendEntry {
  label: string;
  filter: GeoStylerLegendFilter | null;
  symbols: ILegendSymbol[];
}

// Match the standard GeoServer legend symbol size.
export const LEGEND_SYMBOL_SIZE = 20;
const legendRenderer = new LegendRenderer({
  size: [LEGEND_SYMBOL_SIZE, LEGEND_SYMBOL_SIZE],
  iconSize: [LEGEND_SYMBOL_SIZE, LEGEND_SYMBOL_SIZE],
});
const styleParser = new OpenLayersParser();

const geometryLabels = {
  [EWfsGeometryType.Point]: "Punt",
  [EWfsGeometryType.Line]: "Lijn",
  [EWfsGeometryType.Polygon]: "Vlak",
};

/**
 * Requests a preview for a single rule independently of the layer's features.
 * @param rule - The legend rule, with only its visible symbolizers.
 * @param alt - The symbol's alternative text, empty when the row label is sufficient.
 * @returns The rendered symbol, or null if the symbol cannot be drawn.
 */
const renderLegendSymbol = async (rule: GeoStylerPreviewRule, alt = ""): Promise<ILegendSymbol | null> => {
  try {
    // GeoStyler's parser clones the rule and cannot clone nested Vue proxies.
    const previewRule: Parameters<LegendRenderer["getRuleIcon"]>[0] = JSON.parse(JSON.stringify(rule));
    return { url: await legendRenderer.getRuleIcon(previewRule), alt };
  } catch (error) {
    console.warn("Unable to draw legend symbol for", rule.name, error);
    return null;
  }
};

/**
 * Draws the map's default WFS style for the relevant geometry families.
 * @param geometryTypes - The geometry families reported by WFS, or an empty list when unknown.
 * @returns The default legend symbols, with all three samples when the geometry is unknown.
 */
export const getDefaultWfsLegendSymbols = async (geometryTypes: EWfsGeometryType[]): Promise<ILegendSymbol[]> => {
  const types = geometryTypes.length ? geometryTypes : Object.values(EWfsGeometryType);
  const symbols = await Promise.all(
    types.map(async (type) => {
      const label = geometryLabels[type];
      const { output, errors } = await styleParser.readStyle(DEFAULT_WFS_STYLES_BY_GEOMETRY[type]);
      const rule = output?.rules[0];
      if (!rule) {
        console.warn("Unable to read default WFS legend style for", label, errors);
        return null;
      }
      return renderLegendSymbol({ name: label, symbolizers: rule.symbolizers }, label);
    }),
  );
  return symbols.filter((symbol) => symbol !== null);
};

/**
 * Builds a legend entry for each visible rule in the layer's style.
 *
 * @param clientStyle - The layer's GeoStyler JSON after resolving any `default` entry.
 * @returns Entries in style order. Rules without an image keep their label and filter.
 */
export const getGeoStylerLegend = async (clientStyle: unknown): Promise<IWfsLegendEntry[]> => {
  const style = clientStyle as GeoStylerStyle | null;
  if (!Array.isArray(style?.rules)) return [];

  const entries = style.rules.flatMap((rule, index) => {
    if (!Array.isArray(rule?.symbolizers)) return [];
    const symbolizers = rule.symbolizers.filter((symbolizer) => symbolizer && symbolizer.visibility !== false);
    if (!symbolizers.length) return [];

    const label = (typeof rule.name === "string" && rule.name.trim()) || `Regel ${index + 1}`;
    // An else rule depends on which other rules match and cannot be selected by its filter alone.
    const filter = !rule.elseRule && isGeoStylerLegendFilter(rule.filter) ? rule.filter : null;
    return [
      renderLegendSymbol({ name: label, symbolizers }).then((symbol) => ({
        label,
        filter,
        symbols: symbol ? [symbol] : [],
      })),
    ];
  });
  return Promise.all(entries);
};
