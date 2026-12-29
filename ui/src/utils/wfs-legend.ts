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
import { DEFAULT_WFS_STYLE } from "@/utils/wfs-style";

type GeoStylerStyle = Parameters<OpenLayersParser["writeStyle"]>[0];
type GeoStylerSymbolizer = GeoStylerStyle["rules"][number]["symbolizers"][number];

interface ILegendSymbol {
  url: string;
  alt: string;
}

export interface IWfsLegendEntry {
  label: string;
  filter: GeoStylerLegendFilter | null;
  symbols: ILegendSymbol[];
}

interface IGeoStylerLegendRule {
  label: string;
  filter: GeoStylerLegendFilter | null;
  symbolizers: GeoStylerSymbolizer[];
}

interface ILegendPreviewStyle {
  style: Style;
  geometry: Geometry;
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
  [EWfsGeometryType.Point]: { alt: "Punt", geometry: previewPoint },
  [EWfsGeometryType.Line]: { alt: "Lijn", geometry: previewLine },
  [EWfsGeometryType.Polygon]: { alt: "Vlak", geometry: previewPolygon },
};

/**
 * Draws the given OpenLayers styles in a legend-sized canvas.
 * @param previewStyles - The styles and their sample geometries.
 * @returns The preview image URL, or null when nothing can be drawn.
 */
const drawLegendPreview = (previewStyles: ILegendPreviewStyle[]): string | null => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;

  const renderer = toContext(context, { size: [LEGEND_SYMBOL_SIZE, LEGEND_SYMBOL_SIZE] });
  let hasPreview = false;
  for (const { style, geometry } of previewStyles) {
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

    renderer.setStyle(style);
    renderer.drawGeometry(geometry);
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
      // writeStyle preloads static icons. A source resolved from a feature may still be idle.
      if (!(image instanceof Icon) || image.getImageState() !== ImageState.IDLE) return;
      const source = image.getSrc();
      if (source && !source.includes("{{")) return parser.preloadIcon(source);
    }),
  );

  const isAreaRule = previewSymbolizers.some((symbolizer) => symbolizer.kind === "Fill");
  const sampleGeometry = isAreaRule ? previewPolygon : previewLine;
  return drawLegendPreview(
    styles.map((style) => {
      const geometry = style.getGeometry();
      if (geometry instanceof Geometry) return { style, geometry };
      return { style, geometry: style.getImage() || style.getText() ? previewPoint : sampleGeometry };
    }),
  );
};

/**
 * Draws the map's default WFS style for the relevant geometry families.
 * @param geometryTypes - The geometry families reported by WFS, or an empty list when unknown.
 * @returns The default legend symbols, with all three samples when the geometry is unknown.
 */
export const getDefaultWfsLegendSymbols = (geometryTypes: EWfsGeometryType[]): ILegendSymbol[] => {
  const types = geometryTypes.length ? geometryTypes : Object.values(EWfsGeometryType);
  return types.flatMap((type) => {
    const { alt, geometry } = defaultSymbols[type];
    const url = drawLegendPreview(DEFAULT_WFS_STYLE.map((style) => ({ style, geometry })));
    return url ? [{ url, alt }] : [];
  });
};

/**
 * Reads the legend's rule names and filters without drawing any previews.
 *
 * @param clientStyle - The layer's GeoStyler JSON after resolving any `default` entry.
 * @returns Visible rules in style order, with filters only for rules that can be used in a WFS request.
 */
export const getGeoStylerLegendRules = (clientStyle: unknown): IGeoStylerLegendRule[] => {
  const style = clientStyle as GeoStylerStyle | null;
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
 * @param clientStyle - The layer's GeoStyler JSON after resolving any `default` entry.
 * @returns Legend entries in style order. Rules without a drawable preview keep their label and filter.
 */
export const getGeoStylerLegend = async (clientStyle: object): Promise<IWfsLegendEntry[]> =>
  Promise.all(
    getGeoStylerLegendRules(clientStyle).map(async ({ label, filter, symbolizers }) => {
      try {
        const url = await renderRulePreview(label, symbolizers);
        return { label, filter, symbols: url ? [{ url, alt: "" }] : [] };
      } catch (error) {
        console.warn("Unable to draw legend symbol for GeoStyler rule", label, error);
        return { label, filter, symbols: [] };
      }
    }),
  );
