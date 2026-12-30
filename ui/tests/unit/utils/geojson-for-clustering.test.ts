import { expect, it } from "vitest";
import Feature from "ol/Feature";
import { MultiPoint, Point } from "ol/geom";
import { get as getProjection } from "ol/proj";
import Cluster from "ol/source/Cluster";
import VectorSource from "ol/source/Vector";
import GeoJSONForClustering from "@/components/MapRenderer/utils/geojson-for-clustering";

it("deduplicates centroids from overlapping loads by the original feature ID", () => {
  const format = new GeoJSONForClustering();
  const source = new VectorSource({ format });
  const response = {
    type: "Feature",
    id: "mills.1",
    properties: { category: "mill" },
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
  expect((centroid.getGeometry() as Point).getCoordinates()).toEqual([10, 5]);

  const [original] = centroid.get("features");
  expect(original).toBe(format.getOriginalFeature(centroid));
  expect(original.getId()).toBe("mills.1");
  expect(original.get("category")).toBe("mill");
  expect(original.getGeometry()).toBeInstanceOf(MultiPoint);
  expect(centroid.get("olcs_3d_geometry")).toBe(original.getGeometry());
});

it("groups a MultiPoint by its centroid and exposes the original cluster member", () => {
  const format = new GeoJSONForClustering();
  const [centroid] = format.readFeatures({
    type: "Feature",
    geometry: {
      type: "MultiPoint",
      coordinates: [
        [0, 0],
        [200, 0],
      ],
    },
  });
  const pointNearEndpoint = new Feature(new Point([10, 0]));
  const pointNearCentroid = new Feature(new Point([110, 0]));
  const source = new VectorSource({ features: [pointNearEndpoint, pointNearCentroid, centroid] });
  const clusters = new Cluster({ distance: 40, source, createCluster: format.createCluster });
  clusters.loadFeatures([-40, -40, 240, 40], 1, getProjection("EPSG:3857")!);

  const membersByX = new Map(
    clusters
      .getFeatures()
      .map((cluster) => [(cluster.getGeometry() as Point).getCoordinates()[0], cluster.get("features")]),
  );
  expect(membersByX.size).toBe(2);
  expect(membersByX.get(10)).toEqual([pointNearEndpoint]);
  expect(membersByX.get(105)).toHaveLength(2);
  expect(membersByX.get(105)).toContain(pointNearCentroid);
  expect(membersByX.get(105)).toContain(format.getOriginalFeature(centroid));

  clusters.loadFeatures([-40, -40, 240, 40], 0.1, getProjection("EPSG:3857")!);
  const original = format.getOriginalFeature(centroid);
  const standalone = clusters.getFeatures().find((cluster) => cluster.get("features")[0] === original);
  expect(standalone?.get("features")).toEqual([original]);
  expect((standalone?.getGeometry() as MultiPoint).getCoordinates()).toEqual([
    [0, 0],
    [200, 0],
  ]);
});
