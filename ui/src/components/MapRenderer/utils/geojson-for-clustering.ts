import Feature from "ol/Feature";
import type { ReadOptions } from "ol/format/Feature";
import GeoJSON from "ol/format/GeoJSON";
import { MultiPoint, Point } from "ol/geom";

/**
 * Reads GeoJSON as point features for OpenLayers clustering.
 *
 * @remarks
 * OpenLayers finds neighbors using the vector source's spatial index. Indexing a
 * MultiPoint's full extent could group it with points far from its centroid, so
 * each MultiPoint is represented by a single point for clustering.
 */
export default class GeoJSONForClustering extends GeoJSON {
  private readonly originalsByCentroid = new WeakMap<Feature, Feature>();

  /**
   * Keeps ordinary points and replaces each non-empty MultiPoint with its centroid.
   * The centroid keeps the original feature ID so overlapping loads can deduplicate it.
   *
   * @param input - The GeoJSON input as a string or parsed object.
   * @param options - OpenLayers read options, including the projection used for clustering.
   * @returns Point features to index in the cluster source. Empty MultiPoints and other geometries are skipped.
   */
  override readFeatures(input: unknown, options?: ReadOptions): Feature[] {
    return super.readFeatures(input, options).flatMap((feature) => {
      const geometry = feature.getGeometry();
      if (geometry instanceof Point) return [feature];
      if (!(geometry instanceof MultiPoint)) return [];

      const coordinates = geometry.getCoordinates();
      if (!coordinates.length) return [];

      let sumX = 0;
      let sumY = 0;
      for (const [x, y] of coordinates) {
        sumX += x;
        sumY += y;
      }

      // OL-Cesium renders the underlying source. Expose the original as the
      // sole member so the existing style and selection code can resolve it.
      const centroid = new Feature({
        geometry: new Point([sumX / coordinates.length, sumY / coordinates.length]),
        features: [feature],
      });
      centroid.setId(feature.getId());
      feature.on("change", () => centroid.changed());
      this.originalsByCentroid.set(centroid, feature);
      return [centroid];
    });
  }

  /**
   * Resolves the original feature used for styling and selection.
   *
   * @param feature - A point feature supplied as input to clustering.
   * @returns The original MultiPoint for a generated centroid, or the input feature for an ordinary point.
   */
  getOriginalFeature = (feature: Feature): Feature => this.originalsByCentroid.get(feature) ?? feature;

  /**
   * Builds a cluster with the original WFS features available for styling and selection.
   *
   * @param geometry - The cluster position calculated by OpenLayers.
   * @param points - The point features OpenLayers grouped into the cluster, including any MultiPoint centroids.
   * @returns The cluster feature at the given position with the original features as members.
   */
  createCluster = (geometry: Point, points: Feature[]): Feature =>
    new Feature({ geometry, features: points.map(this.getOriginalFeature) });
}
