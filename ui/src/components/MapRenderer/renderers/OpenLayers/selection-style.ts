import { Circle, Fill, Stroke, Style } from "ol/style";

/** The shared style for selected OpenLayers features in 2D and 3D. */
export const SELECTION_STYLE = new Style({
  stroke: new Stroke({ color: "rgba(0, 102, 255, 1)", width: 5 }),
  fill: new Fill({ color: "rgba(0, 102, 255, 0.2)" }),
  image: new Circle({
    radius: 10,
    fill: new Fill({ color: "rgba(0, 102, 255, 0.2)" }),
    stroke: new Stroke({ color: "rgba(0, 102, 255, 1)", width: 5 }),
  }),
});
