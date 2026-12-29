import { Circle, Fill, Stroke, Style } from "ol/style";

export const DEFAULT_WFS_STYLE = [
  new Style({
    stroke: new Stroke({ color: "blue", width: 3 }),
    fill: new Fill({ color: "rgba(0, 0, 255, 0.1)" }),
  }),
  new Style({
    image: new Circle({ radius: 10, fill: new Fill({ color: "blue" }) }),
  }),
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
