import {
  Cartesian3,
  Cesium3DTileFeature,
  Cesium3DTileset,
  CesiumTerrainProvider,
  Globe,
  JulianDate,
  Scene,
} from "cesium";
import Map from "ol/Map";
import View from "ol/View";
import { toLonLat } from "ol/proj";
import { register } from "ol/proj/proj4";
import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import { CesiumMap } from "@/components/MapRenderer/renderers/Cesium/ol-cesium";
import { ELayerTypes } from "@/types/layer";
import { getDefinitions } from "@/utils/projections";
import { createLayer } from "../unit/factories/layer.factory";

it("shares the RD view between modes and resolves tileset picks to Atlas layers", async () => {
  register(getDefinitions());
  const center = [155000, 463000];
  const [longitude, latitude] = toLonLat(center, "EPSG:28992");
  const worldCenter = Cartesian3.fromDegrees(longitude, latitude);
  const tilesetUrl = `data:application/json,${encodeURIComponent(
    JSON.stringify({
      asset: { version: "1.1" },
      geometricError: 0,
      root: {
        boundingVolume: { sphere: [worldCenter.x, worldCenter.y, worldCenter.z, 50] },
        geometricError: 0,
      },
    }),
  )}`;
  const layer = createLayer({ source_type: ELayerTypes.TILES_3D, url: tilesetUrl });
  const target = document.createElement("div");
  target.style.cssText = "width: 500px; height: 400px;";
  document.body.appendChild(target);

  const view = new View({ projection: "EPSG:28992", center, zoom: 16, enableRotation: false });
  const map = new Map({ target, view });
  const interactionCount = map.getInteractions().getLength();
  const onPick = vi.fn();
  const onMessage = vi.fn();
  const onMeasurementChange = vi.fn();
  const controller = new CesiumMap({ map, onPick, onMessage, onMeasurementChange });
  const terrainRequest = Promise.withResolvers<CesiumTerrainProvider>();
  const loadTerrain = vi.spyOn(CesiumTerrainProvider, "fromUrl").mockReturnValue(terrainRequest.promise);
  const pickGround = vi.spyOn(Globe.prototype, "pick").mockReturnValue(undefined);
  const loadTileset = vi.spyOn(Cesium3DTileset, "fromUrl");
  const pick = vi.spyOn(Scene.prototype, "pick");
  onTestFinished(() => {
    controller.destroy();
    map.dispose();
    target.remove();
    vi.restoreAllMocks();
  });

  controller.setLayers([layer]);
  expect(await controller.setEnabled(false)).toBe(false);
  expect(loadTerrain).not.toHaveBeenCalled();
  expect(await controller.setEnabled(true)).toBe(true);
  expect(onMessage).not.toHaveBeenCalled();
  expect(map.getView()).toBe(view);
  expect(map.getInteractions().getLength()).toBe(0);
  await vi.waitFor(() => expect(loadTileset).toHaveBeenCalledExactlyOnceWith(tilesetUrl));
  const tileset = await loadTileset.mock.results[0].value;
  expect(tileset).toBeInstanceOf(Cesium3DTileset);

  const canvas = target.querySelector("canvas")!;
  await expect.element(page.elementLocator(canvas)).toBeVisible();
  const properties: Record<string, unknown> = {
    identifier: "building-1",
    floors: 3,
    active: false,
    missing: null,
  };
  const feature: Cesium3DTileFeature = Object.create(Cesium3DTileFeature.prototype, {
    tileset: { value: tileset },
    pickId: { value: undefined },
    getPropertyIds: { value: () => Object.keys(properties) },
    getProperty: { value: (key: string) => properties[key] },
  });
  pick.mockReturnValue(feature);
  await page.elementLocator(canvas).click();

  const [result] = onPick.mock.lastCall!;
  expect(result.feature).toEqual({ layer, properties: { identifier: "building-1", floors: 3, active: false } });
  expect(result.location.coordinate[0]).toBeCloseTo(center[0], -1);
  expect(result.location.coordinate[1]).toBeCloseTo(center[1], -1);

  const scene = pick.mock.contexts[0] as Scene;
  expect(scene.globe.depthTestAgainstTerrain).toBe(false);
  expect(scene.shadowMap.enabled).toBe(false);

  const sunTime = new Date("2026-06-21T07:00:00Z");
  const julianSunTime = JulianDate.fromDate(sunTime);
  controller.setSunAndShadows(true, sunTime);
  expect(scene.shadowMap.enabled).toBe(true);
  await vi.waitFor(() => expect(scene.lastRenderTime).toEqual(julianSunTime));

  controller.setMeasurementEnabled(true);
  pick.mockReturnValue(undefined);
  pickGround.mockReturnValue(worldCenter);
  await page.elementLocator(canvas).click();
  expect(onMeasurementChange).toHaveBeenLastCalledWith({ step: "second" });

  const roof = Cartesian3.fromDegrees(longitude, latitude + 0.0001, 18);
  pick.mockReturnValue(feature);
  vi.spyOn(scene, "pickPosition").mockReturnValue(roof);
  const tooltip = target.querySelector(".cesium-measure-tooltip")!;
  await page.elementLocator(canvas).hover({ position: { x: 200, y: 180 } });
  await vi.waitFor(() => expect(tooltip.textContent).toContain("Hoogteverschil: 18 m"));
  await page.elementLocator(canvas).click();
  const [measurement] = onMeasurementChange.mock.lastCall!;
  expect(measurement.step).toBe("complete");
  expect(measurement.heightDifference).toBeCloseTo(18);
  expect(measurement.distance).toBeCloseTo(Cartesian3.distance(worldCenter, roof));
  expect(onPick).toHaveBeenCalledTimes(1);
  expect(tooltip.classList.contains("ol-tooltip-static")).toBe(true);
  pickGround.mockReturnValue(undefined);

  view.setCenter([155500, 463500]);
  view.setZoom(17);
  const nextCameraPosition = Cartesian3.clone(scene.camera.positionWC);
  scene.camera.moveRight(250);
  expect(Cartesian3.distance(nextCameraPosition, scene.camera.positionWC)).toBeGreaterThan(200);
  expect(await controller.setEnabled(false)).toBe(false);
  expect(scene.shadowMap.enabled).toBe(false);
  expect(onMeasurementChange).toHaveBeenLastCalledWith(null);
  expect(target.querySelector(".cesium-measure-tooltip")).toBeNull();
  expect(view.getCenter()?.[0]).toBeGreaterThan(155600);
  expect(view.getZoom()).toBeCloseTo(17, 0);
  expect(view.getRotation()).toBe(0);
  expect(map.getInteractions().getLength()).toBe(interactionCount);

  await controller.setEnabled(true);
  view.setCenter(center);
  view.setZoom(19);
  controller.syncCameraFromView();
  await controller.setEnabled(false);
  expect(view.getCenter()).toEqual(center);
  expect(view.getZoom()).toBe(19);

  await controller.setEnabled(true);
  scene.camera.moveRight(50);
  scene.camera.moveEnd.raiseEvent();
  const startZoom = view.getZoom()!;
  const endZoom = startZoom - 2;
  const startCameraPosition = Cartesian3.clone(scene.camera.positionWC);
  const frames: { zoom: number; cameraDistance: number }[] = [];
  const stopRecording = scene.postRender.addEventListener(() => {
    frames.push({
      zoom: view.getZoom()!,
      cameraDistance: Cartesian3.distance(startCameraPosition, scene.camera.positionWC),
    });
  });
  const animationStart = Date.now();
  vi.setSystemTime(animationStart);
  try {
    const animation = Promise.withResolvers<boolean>();
    view.animate({ zoom: endZoom, duration: 500 }, animation.resolve);
    // Hold the middle of the animation until Cesium has time to draw it.
    vi.setSystemTime(animationStart + 250);
    await vi.waitFor(
      () => {
        expect(
          frames.some((frame) => frame.zoom < startZoom && frame.zoom > endZoom && frame.cameraDistance > 1),
          "Expected Cesium to move before the zoom animation finished.",
        ).toBe(true);
      },
      { timeout: 5000 },
    );
    vi.setSystemTime(animationStart + 500);
    expect(await animation.promise).toBe(true);
  } finally {
    stopRecording();
    vi.useRealTimers();
  }
  expect(view.getZoom()).toBeCloseTo(endZoom);

  const interruptedAnimation = Promise.withResolvers<boolean>();
  view.animate({ zoom: startZoom, duration: 1000 }, interruptedAnimation.resolve);
  scene.canvas.dispatchEvent(new WheelEvent("wheel"));
  expect(await interruptedAnimation.promise).toBe(false);
  expect(view.getAnimating()).toBe(false);
});
