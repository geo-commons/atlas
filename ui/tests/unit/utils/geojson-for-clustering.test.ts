import { expect, it } from "vitest";
import { MultiPoint, Point } from "ol/geom";
import VectorSource from "ol/source/Vector";
import GeoJSONForClustering from "@/components/MapRenderer/utils/geojson-for-clustering";

it("deduplicates centroids from overlapping loads by the original feature ID", () => {
  const format = new GeoJSONForClustering();
  const source = new VectorSource({ format });
  const response = {
    type: "Feature",
    id: "mills.1",
    geometry: {
      type: "MultiPoint",
      coordinates: [
        [0, 0],
        [20, 10],
      ],
    },
  };
  source.addFeatures(format.readFeatures(response));
  source.addFeatures(format.readFeatures(response));

  const features = source.getFeatures();
  expect(features).toHaveLength(1);
  const [centroid] = features;
  expect(centroid.getGeometry()).toBeInstanceOf(Point);
  expect(format.getOriginalFeature(centroid).getGeometry()).toBeInstanceOf(MultiPoint);
});
