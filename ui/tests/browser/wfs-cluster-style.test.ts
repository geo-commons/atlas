import { createPinia } from "pinia";
import { createApp, h, shallowRef } from "vue";
import { expect, it, onTestFinished } from "vitest";
import Map from "ol/Map";
import View from "ol/View";
import type VectorLayer from "ol/layer/Vector";
import type Cluster from "ol/source/Cluster";
import OlWfsLayer from "@/components/MapRenderer/renderers/OpenLayers/components/OlWfsLayer.vue";

it("renders styled singletons and shows a count when a WFS MultiPoint clusters with another feature", async () => {
  const view = new View({ center: [100, 1000], resolution: 1 });
  const map = new Map({ view, controls: [], interactions: [], pixelRatio: 1 });
  const container = document.createElement("div");
  const target = document.createElement("div");
  target.style.cssText = "width: 480px; height: 200px";
  document.body.append(container, target);

  const clientStyle = shallowRef<Record<string, unknown>>({
    default: {
      name: "Categories",
      rules: [
        {
          name: "Multipoint category",
          filter: ["==", "category", "first"],
          symbolizers: [{ kind: "Mark", wellKnownName: "circle", color: "#ff0000", radius: 8 }],
        },
        {
          name: "Other categories",
          elseRule: true,
          symbolizers: [{ kind: "Mark", wellKnownName: "circle", color: "#008000", radius: 8 }],
        },
      ],
    },
  });
  const app = createApp({
    render: () =>
      h(OlWfsLayer, {
        id: "wfs-categories",
        mapId: "wfs-cluster-style-test",
        name: "categories",
        url: "https://example.test/wfs",
        isClustered: true,
        isVisible: true,
        clientStyle: clientStyle.value,
      }),
  });
  app.use(createPinia());
  app.provide("map", map);
  app.mount(container);
  onTestFinished(() => {
    app.unmount();
    map.dispose();
    container.remove();
    target.remove();
  });

  await expect.poll(() => map.getLayers().getLength()).toBe(1);
  const layer = map.getLayers().item(0) as VectorLayer;
  const clusters = layer.getSource() as Cluster;
  const source = clusters.getSource()!;
  source.setLoader(() => {});
  source.addFeatures(
    source.getFormat()!.readFeatures({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { category: "first" },
          geometry: {
            type: "MultiPoint",
            coordinates: [
              [0, 1000],
              [200, 1000],
            ],
          },
        },
        { type: "Feature", properties: { category: "second" }, geometry: { type: "Point", coordinates: [130, 1000] } },
      ],
    }),
  );
  map.setTarget(target);
  map.renderSync();

  const [group] = clusters.getFeatures();
  expect(clusters.getFeatures()).toHaveLength(1);
  const groupStyle = layer.getStyleFunction()!(group, 1);
  expect(!Array.isArray(groupStyle) && groupStyle?.getText()?.getText()).toBe("2");

  view.setResolution(0.5);
  map.renderSync();
  expect(clusters.getFeatures()).toHaveLength(2);

  const pixelAt = (x: number) => {
    const [pixelX, pixelY] = map.getPixelFromCoordinate([x, 1000]);
    const context = target.querySelector("canvas")!.getContext("2d")!;
    return Array.from(context.getImageData(pixelX, pixelY, 1, 1).data);
  };
  // GeoStyler marks can load an SVG asynchronously before OpenLayers renders them.
  await expect.poll(() => pixelAt(0)).toEqual([255, 0, 0, 255]);
  expect(pixelAt(200)).toEqual([255, 0, 0, 255]);
  expect(pixelAt(100)).toEqual([0, 0, 0, 0]);
  await expect.poll(() => pixelAt(130)).toEqual([0, 128, 0, 255]);

  clientStyle.value = {};
  await expect
    .poll(() => {
      map.renderSync();
      return pixelAt(0);
    })
    .toEqual([0, 0, 255, 255]);
  expect(pixelAt(200)).toEqual([0, 0, 255, 255]);
});
