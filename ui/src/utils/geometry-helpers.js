import GeoJSON from "ol/format/GeoJSON";
import { getCenter } from "ol/extent";

/**
 * Finds a point on the feature for the map marker.
 *
 * @remarks
 * The centre of the bounding box can be outside the shape. In that case, use
 * the closest point on the shape.
 *
 * @param feature - The selected GeoJSON feature.
 * @param readOptions - The coordinate system options for reading the feature.
 * @returns A point in the feature's output coordinate system.
 */
export const getFeatureCenterCoordinates = (feature, readOptions) => {
  const geometry = new GeoJSON().readFeature(feature, readOptions).getGeometry();
  const geometryExtent = geometry.getExtent();
  const center = getCenter(geometryExtent);

  return geometry.containsXY(center[0], center[1]) ? center : geometry.getClosestPoint(center);
};
