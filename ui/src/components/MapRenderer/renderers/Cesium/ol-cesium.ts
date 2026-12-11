import type {
  Cartesian2,
  Cartesian3,
  Cesium3DTileFeature,
  Cesium3DTileset,
  Entity,
  EntityCollection,
  JulianDate,
  Matrix4,
  PostProcessStage,
  PostProcessStageComposite,
  Scene,
  ScreenSpaceEventHandler,
} from "cesium";
import Feature from "ol/Feature";
import type Layer from "ol/layer/Layer";
import type OlMap from "ol/Map";
import { transform } from "ol/proj";
import type { ILayer } from "@/types/layer";
import type { IGlobeFeature } from "@/types/map";

type CesiumModule = typeof import("cesium");
type OLCesiumInstance = import("olcs").default;
type EdgeDetectionStage = PostProcessStage & { selected: Cesium3DTileFeature[] };

const DEFAULT_TERRAIN_URL =
  "https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/digitaalterreinmodel/quantized-mesh/";
const HIGHLIGHT_COLOR = "#0066ff";
const GLOBE_COLOR = "#dce4ef";
const measurementMeters = new Intl.NumberFormat("nl-NL", { style: "unit", unit: "meter", maximumFractionDigits: 1 });

/** The clicked point in the OpenLayers view projection. */
export interface ICesiumLocation {
  coordinate: [number, number];
}

/** The result of a click in the 3D scene. */
export interface ICesiumPick {
  /** The picked 3D Tiles object, when it belongs to a selectable layer. */
  feature: IGlobeFeature | null;
  /** The original OpenLayers feature behind a picked WFS object. */
  wfsFeature: Feature | null;
  /** The ground point below the cursor, when the click hit the globe. */
  location: ICesiumLocation | null;
}

export interface ICesiumMapOptions {
  map: OlMap;
  onPick: (pick: ICesiumPick) => void;
  onMeasurementChange?: (measurement: TCesiumMeasurement | null) => void;
  onMessage?: (message: string) => void;
  terrainUrl?: string;
}

interface IMeasurementResult {
  step: "complete";
  distance: number;
  heightDifference: number;
}

export type TCesiumMeasurement = { step: "first" | "second" } | IMeasurementResult;

interface ITilesetState {
  url: string;
  tileset?: Cesium3DTileset;
}

/**
 * Adds a 3D Cesium view to an existing OpenLayers map and keeps both in sync.
 * Raster and vector layers are synchronized by OL-Cesium; this controller only
 * adds Atlas's 3D layers, picking and tools.
 */
export class CesiumMap {
  private readonly map: OlMap;
  private readonly onPick: (pick: ICesiumPick) => void;
  private readonly onMeasurementChange?: ICesiumMapOptions["onMeasurementChange"];
  private readonly onMessage?: (message: string) => void;
  private readonly terrainUrl: string;
  private cesium: CesiumModule | null = null;
  private ol3d: OLCesiumInstance | null = null;
  private scene: Scene | null = null;
  private clickHandler: ScreenSpaceEventHandler | null = null;
  private edge: EdgeDetectionStage | null = null;
  private silhouette: PostProcessStageComposite | null = null;
  private cameraFromView: Matrix4 | undefined;
  private sunTime: JulianDate | undefined;
  private measuring = false;
  private measurementStart: Cartesian3 | undefined;
  private measurementEnd: Cartesian3 | undefined;
  private measurementEntities: Entity[] = [];
  private measurementTooltip: HTMLDivElement | null = null;
  private measurementPreviewFrame = 0;
  private tilesets = new Map<string, ITilesetState>();
  private layers: ILayer[] = [];
  private initializing: Promise<void> | null = null;
  private destroyed = false;

  constructor(options: ICesiumMapOptions) {
    this.map = options.map;
    this.onPick = options.onPick;
    this.onMeasurementChange = options.onMeasurementChange;
    this.onMessage = options.onMessage;
    this.terrainUrl = options.terrainUrl ?? DEFAULT_TERRAIN_URL;
  }

  /** Updates the visible 3D Tiles layers. */
  setLayers(layers: ILayer[]) {
    this.layers = layers;
    this.syncTilesets();
  }

  /** Shows or hides the 3D view without recreating the Cesium scene. */
  async setEnabled(enabled: boolean) {
    if (enabled && !this.ol3d && !this.destroyed) {
      this.initializing ??= this.createOlCesium().finally(() => {
        this.initializing = null;
      });
      await this.initializing;
    }

    const ol3d = this.ol3d;
    if (!ol3d) {
      return false;
    }

    try {
      if (enabled && !ol3d.getEnabled()) {
        ol3d.setEnabled(true);
        ol3d.getCamera().setTilt(Math.PI / 4);
        this.rememberCameraFromView();
        this.syncTilesets();
      } else if (!enabled && ol3d.getEnabled()) {
        const view = this.map.getView();
        if (view.getAnimating()) {
          this.cancelViewAnimation();
          this.syncCameraFromView();
        }
        const center = view.getCenter();
        const resolution = view.getResolution();
        const cameraUnchanged = this.cesium?.Matrix4.equalsEpsilon(
          this.cameraFromView,
          this.scene?.camera.viewMatrix,
          1e-7,
        );
        this.setSunAndShadows(false, null);
        this.setMeasurementEnabled(false);
        ol3d.setEnabled(false);
        // Keep the exact OL target if the user did not move the camera after navigating.
        // A ray cast into newly loaded terrain can otherwise shift that target.
        if (cameraUnchanged && center && resolution !== undefined) {
          view.setCenter(center);
          view.setResolution(resolution);
        }
        view.setRotation(0);
      }
      return ol3d.getEnabled();
    } catch (error) {
      this.releaseScene();
      console.error("Could not switch the 3D map view", error);
      this.onMessage?.("De 3D-kaart kan niet worden geopend.");
      return false;
    }
  }

  /** Shows shadows for the selected time, or uses the live clock when no date is set. */
  setSunAndShadows(enabled: boolean, date: Date | null) {
    if (!this.cesium || !this.scene) {
      return;
    }

    this.sunTime = enabled && date ? this.cesium.JulianDate.fromDate(date, this.sunTime) : undefined;
    this.scene.shadowMap.enabled = enabled;
    this.scene.requestRender();
  }

  /** Rotates around the middle of the view at the current distance and tilt. */
  resetNorth() {
    const Cesium = this.cesium;
    const scene = this.scene;
    if (!Cesium || !scene || !this.ol3d?.getEnabled()) {
      return;
    }

    this.cancelViewAnimation();
    const { camera, canvas, globe } = scene;
    camera.cancelFlight();
    const center = new Cesium.Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2);
    const ray = camera.getPickRay(center);
    const target = (ray && globe.pick(ray, scene)) ?? camera.pickEllipsoid(center);
    if (target) {
      const offset = Cesium.Cartesian3.subtract(target, camera.positionWC, new Cesium.Cartesian3());
      const range = Cesium.Cartesian3.magnitude(offset);
      const up = globe.ellipsoid.geodeticSurfaceNormal(target);
      const pitch = Cesium.Math.asinClamped(Cesium.Cartesian3.dot(offset, up) / range);
      camera.lookAt(target, new Cesium.HeadingPitchRange(0, pitch, range));
      camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    } else {
      // When looking above the horizon there is no ground point to orbit.
      camera.setView({ orientation: { heading: 0, pitch: camera.pitch, roll: 0 } });
    }
    scene.requestRender();
  }

  /** Starts a new measurement, or closes the tool and removes its graphics. */
  setMeasurementEnabled(enabled: boolean) {
    const entities = this.ol3d?.getDataSourceDisplay().defaultDataSource.entities;
    for (const entity of this.measurementEntities) {
      entities?.remove(entity);
    }
    this.measurementEntities = [];
    this.measurementStart = undefined;
    this.measurementEnd = undefined;
    cancelAnimationFrame(this.measurementPreviewFrame);
    this.measurementTooltip?.remove();
    this.measurementTooltip = null;
    this.measuring = Boolean(enabled && this.ol3d?.getEnabled());
    if (this.measuring && this.scene) {
      const tooltip = document.createElement("div");
      tooltip.className = "ol-tooltip ol-tooltip-measure cesium-measure-tooltip";
      tooltip.hidden = true;
      this.scene.canvas.parentElement?.appendChild(tooltip);
      this.measurementTooltip = tooltip;
    }
    this.onMeasurementChange?.(this.measuring ? { step: "first" } : null);
    this.scene?.requestRender();
  }

  /** Removes the 3D Tiles selection highlight. */
  clearSelection() {
    this.setHighlight(null);
  }

  syncCameraFromView() {
    if (this.ol3d?.getEnabled()) {
      this.ol3d.getCamera().readFromView();
      this.rememberCameraFromView();
      this.scene?.requestRender();
    }
  }

  private cancelViewAnimation = () => {
    const view = this.map.getView();
    if (view.getAnimating()) {
      view.cancelAnimations();
    }
  };

  /** Releases all Cesium resources. */
  destroy() {
    this.destroyed = true;
    this.releaseScene();
  }

  private releaseScene() {
    if (this.ol3d?.getEnabled()) {
      this.cancelViewAnimation();
    }
    this.scene?.canvas.removeEventListener("pointerdown", this.cancelViewAnimation);
    this.scene?.canvas.removeEventListener("wheel", this.cancelViewAnimation);
    this.scene?.canvas.removeEventListener("pointerleave", this.hideMeasurementPreview);
    this.clickHandler?.destroy();
    this.clickHandler = null;
    this.tilesets.clear();
    this.setMeasurementEnabled(false);
    this.ol3d?.setEnabled(false);
    this.ol3d?.getAutoRenderLoop()?.disable();
    this.ol3d?.destroy();
    this.ol3d = null;
    this.scene = null;
    this.cesium = null;
    this.edge = null;
    this.silhouette = null;
    this.cameraFromView = undefined;
    this.sunTime = undefined;
  }

  private rememberCameraFromView() {
    if (this.scene && this.cesium) {
      this.cameraFromView = this.cesium.Matrix4.clone(this.scene.camera.viewMatrix, this.cameraFromView);
    }
  }

  /**
   * Creates the Cesium scene on top of the OpenLayers map.
   * Cesium is only downloaded when the 3D view is opened for the first time.
   */
  private async createOlCesium() {
    try {
      const Cesium = await this.loadCesium();
      await import("olcs/css/olcs.css");
      const { default: OLCesium } = await import("olcs");
      if (this.destroyed) {
        return;
      }

      const ol3d = new OLCesium({
        map: this.map,
        stopOpenLayersEventsPropagation: true,
        time: () => this.sunTime ?? Cesium.JulianDate.now(),
      });
      this.ol3d = ol3d;
      const scene = ol3d.getCesiumScene();
      this.scene = scene;
      this.cesium = Cesium;
      scene.backgroundColor = Cesium.Color.fromCssColorString(GLOBE_COLOR);
      scene.globe.baseColor = Cesium.Color.fromCssColorString(GLOBE_COLOR);
      // Let the 3D tileset render over the globe's separate elevation mesh.
      scene.globe.depthTestAgainstTerrain = false;
      ol3d.setRefresh2DAfterCameraMoveEndOnly(true);
      ol3d.enableAutoRenderLoop();
      scene.preUpdate.addEventListener(() => {
        if (!this.map.getView().getAnimating()) {
          return;
        }

        if (Cesium.Matrix4.equals(this.cameraFromView, scene.camera.viewMatrix)) {
          // OL-Cesium may briefly ignore view changes after writing back a camera movement.
          this.syncCameraFromView();
        } else {
          this.rememberCameraFromView();
        }
      });
      scene.canvas.addEventListener("pointerdown", this.cancelViewAnimation);
      scene.canvas.addEventListener("wheel", this.cancelViewAnimation, { passive: true });

      this.addHighlight(scene, Cesium);
      this.addClickHandler(scene, Cesium);
      void this.loadTerrain(Cesium, scene);
    } catch (error) {
      this.releaseScene();
      if (this.destroyed) {
        return;
      }
      console.error("Could not open the 3D map", error);
      this.onMessage?.("De 3D-kaart kan niet worden geopend.");
    }
  }

  /** Loads Cesium once and exposes it as the global that OL-Cesium expects. */
  private async loadCesium(): Promise<CesiumModule> {
    // Vite serves the Cesium assets from a different origin from Django during development.
    Object.assign(globalThis, {
      CESIUM_BASE_URL: new URL(`${import.meta.env.BASE_URL}cesium/`, import.meta.url).href,
    });
    const Cesium = await import("cesium");
    Object.assign(globalThis, { Cesium });
    return Cesium;
  }

  /** Adds the PDOK terrain, falling back to a flat globe when it is unavailable. */
  private async loadTerrain(Cesium: CesiumModule, scene: Scene) {
    try {
      const provider = await Cesium.CesiumTerrainProvider.fromUrl(this.terrainUrl);
      if (this.scene === scene) {
        scene.terrainProvider = provider;
        scene.requestRender();
      }
    } catch (error) {
      if (this.scene === scene) {
        console.error("Could not load the 3D terrain", error);
        this.onMessage?.("Het terrein kon niet worden geladen. De kaart gebruikt een vlakke ondergrond.");
      }
    }
  }

  /** Adds a blue silhouette around the picked 3D object, matching the 2D selection style. */
  private addHighlight(scene: Scene, Cesium: CesiumModule) {
    if (!Cesium.PostProcessStageLibrary.isSilhouetteSupported(scene)) {
      return;
    }

    const edge = Cesium.PostProcessStageLibrary.createEdgeDetectionStage() as EdgeDetectionStage;
    const silhouette = scene.postProcessStages.add(
      Cesium.PostProcessStageLibrary.createSilhouetteStage([edge]),
    ) as PostProcessStageComposite;
    edge.uniforms.color = Cesium.Color.fromCssColorString(HIGHLIGHT_COLOR);
    silhouette.enabled = false;
    this.edge = edge;
    this.silhouette = silhouette;
  }

  private addClickHandler(scene: Scene, Cesium: CesiumModule) {
    const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
    handler.setInputAction(
      (event: ScreenSpaceEventHandler.PositionedEvent) => this.handleClick(event.position),
      Cesium.ScreenSpaceEventType.LEFT_CLICK,
    );
    handler.setInputAction(
      ({ endPosition }: ScreenSpaceEventHandler.MotionEvent) => this.previewMeasurement(endPosition, scene, Cesium),
      Cesium.ScreenSpaceEventType.MOUSE_MOVE,
    );
    scene.canvas.addEventListener("pointerleave", this.hideMeasurementPreview);
    scene.postRender.addEventListener(() => {
      if (this.measurementEnd) {
        this.positionMeasurementTooltip(scene.cartesianToCanvasCoordinates(this.measurementEnd));
      }
    });
    this.clickHandler = handler;
  }

  /** Reads the picked object and the ground point below the cursor. */
  private handleClick(position: Cartesian2) {
    const Cesium = this.cesium;
    const scene = this.scene;
    const ol3d = this.ol3d;
    if (!Cesium || !scene || !ol3d?.getEnabled()) {
      return;
    }

    if (this.measuring) {
      const point = this.pickMeasurementPoint(position, scene, Cesium);
      if (point) {
        this.addMeasurementPoint(point, position, Cesium, ol3d.getDataSourceDisplay().defaultDataSource.entities);
      }
      return;
    }

    const ray = scene.camera.getPickRay(position);
    const picked = scene.pick(position);
    const groundPoint =
      (ray && scene.globe.pick(ray, scene)) ??
      scene.camera.pickEllipsoid(position) ??
      (picked && scene.pickPositionSupported ? scene.pickPosition(position) : undefined);
    const location = groundPoint ? this.getLocation(groundPoint, Cesium) : null;

    const feature = this.readTilesetFeature(picked);
    const wfsFeature = this.readWfsFeature(picked);
    this.setHighlight(feature && !feature.layer.disable_highlighted_style ? (picked as Cesium3DTileFeature) : null);

    this.onPick({ feature, wfsFeature, location });
  }

  private pickMeasurementPoint(position: Cartesian2, scene: Scene, Cesium: CesiumModule) {
    const picked = scene.pick(position);
    if (picked instanceof Cesium.Cesium3DTileFeature || picked?.primitive instanceof Cesium.Cesium3DTileset) {
      return scene.pickPositionSupported ? scene.pickPosition(position) : undefined;
    }
    const ray = scene.camera.getPickRay(position);
    return ray && scene.globe.pick(ray, scene);
  }

  private addMeasurementPoint(
    position: Cartesian3,
    screenPosition: Cartesian2,
    Cesium: CesiumModule,
    entities: EntityCollection,
  ) {
    cancelAnimationFrame(this.measurementPreviewFrame);
    const start = this.measurementStart;
    const color = Cesium.Color.fromCssColorString(HIGHLIGHT_COLOR);
    const point = {
      pixelSize: 9,
      color,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    };
    if (!start) {
      this.measurementStart = position;
      this.measurementEntities.push(entities.add({ position, point }));
      this.onMeasurementChange?.({ step: "second" });
      this.showMeasurementTooltip(screenPosition);
    } else {
      this.measurementEntities.push(
        entities.add({
          position,
          point,
          polyline: {
            positions: [start, position],
            arcType: Cesium.ArcType.NONE,
            material: color,
            depthFailMaterial: new Cesium.PolylineDashMaterialProperty({ color }),
            width: 3,
          },
        }),
      );
      this.measuring = false;
      this.measurementEnd = position;
      const result = this.getMeasurementResult(start, position, Cesium);
      this.measurementTooltip?.classList.replace("ol-tooltip-measure", "ol-tooltip-static");
      this.showMeasurementTooltip(screenPosition, result);
      this.onMeasurementChange?.(result);
    }
    this.scene?.requestRender();
  }

  private previewMeasurement(position: Cartesian2, scene: Scene, Cesium: CesiumModule) {
    if (!this.measuring) {
      return;
    }

    cancelAnimationFrame(this.measurementPreviewFrame);
    const pixel = Cesium.Cartesian2.clone(position);
    this.measurementPreviewFrame = requestAnimationFrame(() => {
      const start = this.measurementStart;
      const end = start && this.pickMeasurementPoint(pixel, scene, Cesium);
      this.showMeasurementTooltip(pixel, start && end ? this.getMeasurementResult(start, end, Cesium) : undefined);
    });
  }

  private hideMeasurementPreview = () => {
    if (this.measuring) {
      cancelAnimationFrame(this.measurementPreviewFrame);
      this.positionMeasurementTooltip(undefined);
    }
  };

  private getMeasurementResult(start: Cartesian3, end: Cartesian3, Cesium: CesiumModule): IMeasurementResult {
    return {
      step: "complete",
      distance: Cesium.Cartesian3.distance(start, end),
      heightDifference: Math.abs(
        Cesium.Cartographic.fromCartesian(end).height - Cesium.Cartographic.fromCartesian(start).height,
      ),
    };
  }

  private showMeasurementTooltip(position: Cartesian2, result?: IMeasurementResult) {
    if (!this.measurementTooltip) {
      return;
    }
    this.measurementTooltip.textContent = result
      ? `3D-afstand: ${measurementMeters.format(result.distance)}\nHoogteverschil: ${measurementMeters.format(result.heightDifference)}`
      : `Klik op het ${this.measurementStart ? "tweede" : "eerste"} punt`;
    this.positionMeasurementTooltip(position);
  }

  private positionMeasurementTooltip(position: Cartesian2 | undefined) {
    const tooltip = this.measurementTooltip;
    if (!tooltip) {
      return;
    }
    tooltip.hidden = !position;
    if (position) {
      tooltip.style.left = `${position.x}px`;
      tooltip.style.top = `${position.y}px`;
    }
  }

  /** Converts a Cesium position to the OpenLayers view projection. */
  private getLocation(cartesian: Cartesian3, Cesium: CesiumModule): ICesiumLocation {
    const projection = this.map.getView().getProjection();
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const coordinate = transform(
      [Cesium.Math.toDegrees(cartographic.longitude), Cesium.Math.toDegrees(cartographic.latitude)],
      "EPSG:4326",
      projection,
    ) as [number, number];
    return { coordinate };
  }

  /** OL-Cesium attaches the source feature and layer to the picked primitive. */
  private readWfsFeature(picked: { primitive?: { olLayer?: Layer; olFeature?: Feature } } | undefined): Feature | null {
    // Tileset features expose a primitive getter instead of this vector pick wrapper.
    const { olLayer, olFeature } = picked && Object.hasOwn(picked, "primitive") ? (picked.primitive ?? {}) : {};
    if (!(olFeature instanceof Feature) || !olLayer?.get("selectable") || !olLayer.getVisible()) {
      return null;
    }

    const zoom = this.map.getView().getZoom();
    if (zoom === undefined || zoom <= olLayer.getMinZoom() || zoom > olLayer.getMaxZoom()) {
      return null;
    }

    const layerId = olFeature.get("layer_id");
    return layerId && layerId === olLayer.get("id") ? olFeature : null;
  }

  /** Reads the properties of a picked 3D Tiles object if its layer may show details. */
  private readTilesetFeature(picked: unknown): IGlobeFeature | null {
    const Cesium = this.cesium;
    if (!Cesium || !(picked instanceof Cesium.Cesium3DTileFeature)) {
      return null;
    }

    const layer = this.findTilesetLayer(picked.tileset);
    if (!layer?.is_selectable || !layer.show_in_detail_panel) {
      return null;
    }

    const properties = Object.fromEntries(
      picked.getPropertyIds().flatMap((name): [string, string | number | boolean][] => {
        const value: unknown = picked.getProperty(name);
        if (value == null) {
          return [];
        }

        return [[name, typeof value === "number" || typeof value === "boolean" ? value : String(value)]];
      }),
    );

    return { layer, properties };
  }

  private findTilesetLayer(tileset: Cesium3DTileset): ILayer | undefined {
    for (const [id, state] of this.tilesets) {
      if (state.tileset === tileset) {
        return this.layers.find((layer) => layer.id === id);
      }
    }

    return undefined;
  }

  private setHighlight(picked: Cesium3DTileFeature | null) {
    if (!this.edge || !this.silhouette) {
      return;
    }

    this.edge.selected = picked ? [picked] : [];
    this.silhouette.enabled = Boolean(picked);
    this.scene?.requestRender();
  }

  /** Adds and removes Cesium tilesets so they match the visible Atlas layers. */
  private syncTilesets() {
    const Cesium = this.cesium;
    const scene = this.scene;
    if (!Cesium || !scene || !this.ol3d?.getEnabled()) {
      return;
    }

    const urls = new Map(this.layers.map((layer) => [layer.id, layer.url]));
    for (const [id, state] of Array.from(this.tilesets)) {
      if (urls.get(id) !== state.url) {
        this.removeTileset(id, state);
      }
    }

    for (const layer of this.layers) {
      if (this.tilesets.has(layer.id)) {
        continue;
      }

      const state: ITilesetState = { url: layer.url };
      this.tilesets.set(layer.id, state);
      void this.loadTileset(layer, state);
    }
  }

  private async loadTileset(layer: ILayer, state: ITilesetState) {
    const Cesium = this.cesium;
    const scene = this.scene;
    if (!Cesium || !scene) {
      return;
    }

    const isCurrent = () => this.tilesets.get(layer.id) === state && this.scene === scene;
    try {
      const tileset = await Cesium.Cesium3DTileset.fromUrl(state.url);
      if (!isCurrent()) {
        tileset.destroy();
        return;
      }

      const removeTileFailedListener = tileset.tileFailed.addEventListener(() => {
        removeTileFailedListener();
        if (isCurrent()) {
          this.onMessage?.(`Een deel van ${layer.title} kon niet worden geladen.`);
        }
      });
      scene.primitives.add(tileset);
      state.tileset = tileset;
      scene.requestRender();
    } catch (error) {
      if (isCurrent()) {
        console.error("Could not load the 3D Tiles layer", error);
        this.onMessage?.(`${layer.title} kon niet worden geladen.`);
      }
    }
  }

  private removeTileset(id: string, state: ITilesetState) {
    this.tilesets.delete(id);
    if (state.tileset && this.scene) {
      this.scene.primitives.remove(state.tileset);
      this.scene.requestRender();
    }
  }
}
