import { getCenter } from "ol/extent";

/**
 * Finds a point on the feature for the map marker.
 *
 * @remarks
 * The centre of the bounding box can be outside the shape. In that case, use
 * the closest point on the shape.
 *
 * @param {import("ol/geom/Geometry").default} geometry - The shape shown on the map.
 * @returns A point in the geometry's coordinate system.
 */
export const getGeometryCenterCoordinates = (geometry) => {
  const center = getCenter(geometry.getExtent());

  return geometry.containsXY(center[0], center[1]) ? center : geometry.getClosestPoint(center);
};
