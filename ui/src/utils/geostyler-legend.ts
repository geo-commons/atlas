import OpenLayersParser from "geostyler-openlayers-parser";
import Feature from "ol/Feature";
import ImageState from "ol/ImageState";
import { Geometry, LineString, Point } from "ol/geom";
import { fromExtent } from "ol/geom/Polygon";
import { toContext } from "ol/render";
import { Icon, Style } from "ol/style";
import type { GeoStylerLegendFilter } from "@/types/mapStore";
import { isGeoStylerLegendFilter } from "@/utils/layer-filter-wfs";
import { EWfsGeometryType } from "@/utils/wfs-describe-feature-type";
import { DEFAULT_WFS_STYLE, getWfsClientStyle } from "@/utils/wfs-style";

type GeoStylerStyle = Parameters<OpenLayersParser["writeStyle"]>[0];
type GeoStylerSymbolizer = GeoStylerStyle["rules"][number]["symbolizers"][number];

export interface IGeoStylerLegendEntry {
  label: string;
  filter: GeoStylerLegendFilter | null;
  previewUrl: string | null;
}

interface IGeoStylerLegendRule {
  label: string;
  filter: GeoStylerLegendFilter | null;
  symbolizers: GeoStylerSymbolizer[];
}

// Match the standard GeoServer legend symbol size.
export const LEGEND_SYMBOL_SIZE = 20;
const previewCenter = LEGEND_SYMBOL_SIZE / 2;
const previewPoint = new Point([previewCenter, previewCenter]);
const previewLine = new LineString([
  [2, previewCenter],
  [LEGEND_SYMBOL_SIZE - 2, previewCenter],
]);
const previewPolygon = fromExtent([3, 4, LEGEND_SYMBOL_SIZE - 3, LEGEND_SYMBOL_SIZE - 4]);
const parser = new OpenLayersParser();

const defaultSymbols = {
  [EWfsGeometryType.Point]: { label: "Punt", geometry: previewPoint },
  [EWfsGeometryType.Line]: { label: "Lijn", geometry: previewLine },
  [EWfsGeometryType.Polygon]: { label: "Vlak", geometry: previewPolygon },
};

/**
 * Draws the given OpenLayers styles in a legend-sized canvas.
 * @param styles - The styles to draw, with any external icons already loaded.
 * @param getSampleGeometry - Provides a sample geometry when a style does not specify one.
 * @returns The preview image URL, or null when nothing can be drawn.
 */
const drawLegendPreview = (styles: Style[], getSampleGeometry: (style: Style) => Geometry): string | null => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;

  const renderer = toContext(context, { size: [LEGEND_SYMBOL_SIZE, LEGEND_SYMBOL_SIZE] });
  let hasPreview = false;
  for (const style of styles) {
    const image = style.getImage();
    if (image && image.getImageState() !== ImageState.LOADED) continue;

    if (image instanceof Icon) {
      const size = Math.max(image.getWidth() ?? 0, image.getHeight() ?? 0);
      if (size > LEGEND_SYMBOL_SIZE) {
        const ratio = LEGEND_SYMBOL_SIZE / size;
        const [scaleX, scaleY] = image.getScaleArray();
        image.setScale([scaleX * ratio, scaleY * ratio]);
      }
    }

    const styleGeometry = style.getGeometry();
    renderer.setStyle(style);
    renderer.drawGeometry(styleGeometry instanceof Geometry ? styleGeometry : getSampleGeometry(style));
    hasPreview = true;
  }

  return hasPreview ? canvas.toDataURL() : null;
};

const renderRulePreview = async (label: string, symbolizers: GeoStylerSymbolizer[]): Promise<string | null> => {
  // The parser clones its input and cannot clone Vue proxies. Copy the configured JSON, including nested edits.
  const previewSymbolizers: GeoStylerSymbolizer[] = JSON.parse(JSON.stringify(symbolizers));
  // Preview the rule without evaluating its filter or scale limits against a real feature.
  const { output, errors } = await parser.writeStyle({
    name: label,
    rules: [{ name: label, symbolizers: previewSymbolizers }],
  });
  if (errors?.length) throw errors[0];

  const previewStyle = typeof output === "function" ? output(new Feature(previewLine), 1) : output;
  const styles = [previewStyle].flat().filter((style): style is Style => style instanceof Style);
  if (!styles.length) return null;

  await Promise.all(
    styles.map((style) => {
      const image = style.getImage();
      const source = image instanceof Icon ? image.getSrc() : undefined;
      return source && !source.includes("{{") ? parser.preloadIcon(source) : undefined;
    }),
  );

  const isAreaRule = previewSymbolizers.some((symbolizer) => symbolizer.kind === "Fill");
  const sampleGeometry = isAreaRule ? previewPolygon : previewLine;
  return drawLegendPreview(styles, (style) => (style.getImage() || style.getText() ? previewPoint : sampleGeometry));
};

/**
 * Draws the map's default WFS style for the relevant geometry families.
 * @param geometryTypes - The geometry families reported by WFS, or an empty list when unknown.
 * @returns The default legend symbols, with all three samples when the geometry is unknown.
 */
export const getDefaultWfsLegendSymbols = (geometryTypes: EWfsGeometryType[]) => {
  const types = geometryTypes.length ? geometryTypes : Object.values(EWfsGeometryType);
  return types.flatMap((type) => {
    const { label, geometry } = defaultSymbols[type];
    const url = drawLegendPreview(DEFAULT_WFS_STYLE, () => geometry);
    return url ? [{ type, label, url }] : [];
  });
};

/**
 * Reads the legend's rule names and filters without drawing any previews.
 *
 * @param clientStyle - The layer's style JSON, optionally wrapped in a `default` entry.
 * @returns Visible rules in style order, with filters only for rules that can be used in a WFS request.
 */
export const getGeoStylerLegendRules = (clientStyle: unknown): IGeoStylerLegendRule[] => {
  const style = getWfsClientStyle(clientStyle) as GeoStylerStyle | null;
  if (!Array.isArray(style?.rules)) return [];

  return style.rules.flatMap((rule, index) => {
    if (!Array.isArray(rule?.symbolizers)) return [];
    const symbolizers = rule.symbolizers.filter((symbolizer) => symbolizer && symbolizer.visibility !== false);
    if (!symbolizers.length) return [];

    const label = (typeof rule.name === "string" && rule.name.trim()) || `Regel ${index + 1}`;
    // An else rule depends on which other rules match and cannot be selected by its filter alone.
    const filter = !rule.elseRule && isGeoStylerLegendFilter(rule.filter) ? rule.filter : null;
    return [{ label, filter, symbolizers }];
  });
};

/**
 * Draws a symbol preview for each visible GeoStyler legend rule.
 *
 * @param clientStyle - The layer's style JSON, optionally wrapped in a `default` entry.
 * @returns Legend entries in style order. Rules without a drawable preview keep their label and filter.
 */
export const getGeoStylerLegend = async (clientStyle: unknown): Promise<IGeoStylerLegendEntry[]> =>
  Promise.all(
    getGeoStylerLegendRules(clientStyle).map(async ({ label, filter, symbolizers }) => {
      try {
        return { label, filter, previewUrl: await renderRulePreview(label, symbolizers) };
      } catch (error) {
        console.warn("Unable to draw legend symbol for GeoStyler rule", label, error);
        return { label, filter, previewUrl: null };
      }
    }),
  );
