import { Circle, Fill, Stroke, Style } from "ol/style";
import { EWfsGeometryType } from "@/utils/wfs-describe-feature-type";

const defaultStroke = new Stroke({ color: "blue", width: 3 });

export const DEFAULT_WFS_STYLES_BY_GEOMETRY = {
  [EWfsGeometryType.Point]: new Style({
    image: new Circle({ radius: 10, fill: new Fill({ color: "blue" }) }),
  }),
  [EWfsGeometryType.Line]: new Style({ stroke: defaultStroke }),
  [EWfsGeometryType.Polygon]: new Style({
    stroke: defaultStroke,
    fill: new Fill({ color: "rgba(0, 0, 255, 0.1)" }),
  }),
};

export const DEFAULT_WFS_STYLE = [
  DEFAULT_WFS_STYLES_BY_GEOMETRY[EWfsGeometryType.Polygon],
  DEFAULT_WFS_STYLES_BY_GEOMETRY[EWfsGeometryType.Point],
];

/**
 * Resolves the optional default entry in a WFS client style.
 * @param clientStyle - The configured style JSON.
 * @returns The style object, or null when no client style was supplied.
 */
export const getWfsClientStyle = (clientStyle: unknown): object | null => {
  if (!clientStyle || typeof clientStyle !== "object") return null;

  const style = "default" in clientStyle ? (clientStyle.default ?? clientStyle) : clientStyle;
  if (!style || typeof style !== "object") return null;

  return Object.keys(style).some((key) => key !== "default") ? style : null;
};
