import type {
  Cartesian2,
  Cartesian3,
  Cesium3DTileFeature,
  Cesium3DTileset,
  JulianDate,
  Matrix4,
  PostProcessStage,
  Scene,
  ScreenSpaceEventHandler,
} from "cesium";
import Feature from "ol/Feature";
import type Layer from "ol/layer/Layer";
import type OlMap from "ol/Map";
import { transform } from "ol/proj";
import type { ILayer } from "@/types/layer";
import type { IGlobeFeature } from "@/types/map";
import { CesiumMeasurement, type TMeasurementState } from "./measurement";

type CesiumModule = typeof import("cesium");
type OLCesiumInstance = import("olcs").default;

const DEFAULT_TERRAIN_URL =
  "https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/digitaalterreinmodel/quantized-mesh/";
const HIGHLIGHT_COLOR = "#0066ff";
const GLOBE_COLOR = "#dce4ef";

// Trace the selected pixels so nearby terrain at a similar depth does not erase the outline.
const SELECTION_OUTLINE_SHADER = `
  uniform sampler2D colorTexture;
  uniform vec4 color;
  in vec2 v_textureCoordinates;

  void main() {
    out_FragColor = texture(colorTexture, v_textureCoordinates);

    #ifdef CZM_SELECTED_FEATURE
    vec2 pixelSize = czm_pixelRatio / czm_viewport.zw;
    if (!czm_selected()) {
      for (int x = -1; x <= 1; x++) {
        for (int y = -1; y <= 1; y++) {
          if (czm_selected(vec2(float(x), float(y)) * pixelSize)) {
            out_FragColor = color;
            return;
          }
        }
      }
    }
    #endif
  }
`;

/** A point in the coordinate system of the OpenLayers view. */
export interface ICesiumLocation {
  /** The map coordinates in `[x, y]` order. */
  coordinate: [number, number];
}

/** The result of a click in the 3D scene. */
export interface ICesiumPick {
  /** The 3D Tiles object, or `null` if it cannot show details. */
  feature: IGlobeFeature | null;
  /** The original OpenLayers feature, or `null` if no WFS object was selected. */
  wfsFeature: Feature | null;
  /** The point used to look up ground layers, or `null` if no point was found. */
  location: ICesiumLocation | null;
}

/** The map and callbacks used by the 3D view. */
export interface ICesiumMapOptions {
  /** The OpenLayers map shared by the 2D and 3D views. */
  olMap: OlMap;
  /** Called after a click in 3D when the measurement tool is not taking points. */
  onPick: (pick: ICesiumPick) => void;
  /** Called when the measurement step changes. A `null` value means the tool is closed. */
  onMeasurementChange?: (state: TMeasurementState | null) => void;
  /** Shows a message when the 3D view or one of its layers fails to load. */
  onMessage?: (message: string) => void;
  /** The terrain service URL. The PDOK terrain is used if no URL is given. */
  terrainUrl?: string;
}

/** A layer URL and its Cesium tileset once loading is complete. */
interface ITilesetState {
  url: string;
  opacity: number;
  tileset?: Cesium3DTileset;
}

/**
 * Adds a 3D Cesium view to an existing OpenLayers map.
 *
 * @remarks
 * OL-Cesium shares the camera position and map layers between the views.
 * This class manages 3D Tiles, object selection and the 3D tools.
 */
export class CesiumMap {
  private readonly olMap: OlMap;
  private readonly onPick: (pick: ICesiumPick) => void;
  private readonly onMeasurementChange?: ICesiumMapOptions["onMeasurementChange"];
  private readonly onMessage?: (message: string) => void;
  private readonly terrainUrl: string;
  private cesium: CesiumModule | null = null;
  private ol3d: OLCesiumInstance | null = null;
  private scene: Scene | null = null;
  private clickHandler: ScreenSpaceEventHandler | null = null;
  private selectionOutline: PostProcessStage | null = null;
  private lastCameraMatrix: Matrix4 | undefined;
  private sunTime: JulianDate | undefined;
  private measurement: CesiumMeasurement | null = null;
  private tilesets = new Map<string, ITilesetState>();
  private layers: ILayer[] = [];
  private initializing: Promise<void> | null = null;
  private destroyed = false;

  /**
   * Connects the controller to a map. The scene is created when 3D is first opened.
   *
   * @param options - The map, event callbacks and optional terrain URL.
   */
  constructor(options: ICesiumMapOptions) {
    this.olMap = options.olMap;
    this.onPick = options.onPick;
    this.onMeasurementChange = options.onMeasurementChange;
    this.onMessage = options.onMessage;
    this.terrainUrl = options.terrainUrl ?? DEFAULT_TERRAIN_URL;
  }

  /**
   * Updates the list of layers to draw in 3D.
   *
   * @param layers - The visible 3D Tiles layers.
   */
  setLayers(layers: ILayer[]): void {
    this.layers = layers;
    this.syncTilesets();
  }

  /**
   * Shows or hides the 3D view.
   *
   * @remarks
   * The scene is kept when the user returns to 2D so it can be used again.
   *
   * @param enabled - Set to `true` to open 3D, or `false` to return to 2D.
   * @returns Whether 3D is active after the change.
   */
  async setEnabled(enabled: boolean): Promise<boolean> {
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
        this.rememberCameraMatrix();
        this.syncTilesets();
      } else if (!enabled && ol3d.getEnabled()) {
        this.returnTo2D(ol3d);
      }
      return ol3d.getEnabled();
    } catch (error) {
      this.releaseScene();
      console.error("Could not switch the 3D map view", error);
      this.onMessage?.("De 3D-kaart kan niet worden geopend.");
      return false;
    }
  }

  /**
   * Turns shadows on or off for the current scene.
   *
   * @param enabled - Whether to show shadows.
   * @param date - The time to use for the sun. Pass `null` to use the current time.
   */
  setSunAndShadows(enabled: boolean, date: Date | null): void {
    if (!this.cesium || !this.scene) {
      return;
    }

    this.sunTime = enabled && date ? this.cesium.JulianDate.fromDate(date, this.sunTime) : undefined;
    this.scene.shadowMap.enabled = enabled;
    this.scene.requestRender();
  }

  /**
   * Turns the 3D camera to face north.
   *
   * @remarks
   * If the centre of the view is on the ground, the camera turns around that point
   * and keeps its distance and tilt. Otherwise, the camera turns in place.
   */
  resetNorth(): void {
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

  /**
   * Clears the current measurement and sets the next state of the tool.
   *
   * @param enabled - Whether to start a new measurement while 3D is active.
   */
  setMeasurementEnabled(enabled: boolean): void {
    if (this.measurement) {
      this.measurement.setEnabled(Boolean(enabled && this.ol3d?.getEnabled()));
    } else {
      this.onMeasurementChange?.(null);
    }
  }

  /** Removes the 3D Tiles selection highlight. */
  clearSelection(): void {
    this.setHighlight(null);
  }

  /** Moves the 3D camera to match the current OpenLayers view. */
  syncCameraFromView(): void {
    if (this.ol3d?.getEnabled()) {
      this.ol3d.getCamera().readFromView();
      this.rememberCameraMatrix();
      this.scene?.requestRender();
    }
  }

  /** Stops the OpenLayers animation so it cannot override a new camera move. */
  private cancelViewAnimation = (): void => {
    const view = this.olMap.getView();
    if (view.getAnimating()) {
      view.cancelAnimations();
    }
  };

  /** Stops the controller and releases its scene, even if it is still starting. */
  destroy(): void {
    this.destroyed = true;
    this.releaseScene();
  }

  /**
   * Returns to the flat map and resets the 3D tools.
   *
   * @remarks
   * When disabling 3D, OL-Cesium derives the 2D center and resolution from the
   * point where the camera's line of sight meets the terrain. Terrain that loads
   * in the background can change that point without moving the camera. If the
   * camera has not moved, restore the OpenLayers center and resolution saved
   * just before disabling 3D to avoid an unexpected pan or zoom.
   */
  private returnTo2D(ol3d: OLCesiumInstance): void {
    const view = this.olMap.getView();
    if (view.getAnimating()) {
      this.cancelViewAnimation();
      this.syncCameraFromView();
    }

    const center = view.getCenter();
    const resolution = view.getResolution();
    const cameraUnchanged = this.cesium?.Matrix4.equalsEpsilon(
      this.lastCameraMatrix,
      this.scene?.camera.viewMatrix,
      1e-7,
    );
    this.setSunAndShadows(false, null);
    this.setMeasurementEnabled(false);
    ol3d.setEnabled(false);
    if (cameraUnchanged && center && resolution !== undefined) {
      view.setCenter(center);
      view.setResolution(resolution);
    }
    view.setRotation(0);
  }

  /** Removes input handlers, clears the tools and frees the current scene. */
  private releaseScene(): void {
    if (this.ol3d?.getEnabled()) {
      this.cancelViewAnimation();
    }
    this.scene?.canvas.removeEventListener("pointerdown", this.cancelViewAnimation);
    this.scene?.canvas.removeEventListener("wheel", this.cancelViewAnimation);
    this.clickHandler?.destroy();
    this.clickHandler = null;
    this.tilesets.clear();
    if (this.measurement) {
      this.measurement.destroy();
      this.measurement = null;
    } else {
      this.onMeasurementChange?.(null);
    }
    this.ol3d?.setEnabled(false);
    this.ol3d?.getAutoRenderLoop()?.disable();
    this.ol3d?.destroy();
    this.ol3d = null;
    this.scene = null;
    this.cesium = null;
    this.selectionOutline = null;
    this.lastCameraMatrix = undefined;
    this.sunTime = undefined;
  }

  /** Saves a copy so later camera moves do not change the stored matrix. */
  private rememberCameraMatrix(): void {
    if (this.scene && this.cesium) {
      this.lastCameraMatrix = this.cesium.Matrix4.clone(this.scene.camera.viewMatrix, this.lastCameraMatrix);
    }
  }

  /**
   * Creates the Cesium scene on top of the OpenLayers map.
   *
   * @remarks
   * Load the 3D code on demand. Terrain loads in the background so the globe can open
   * without waiting for the terrain service.
   */
  private async createOlCesium(): Promise<void> {
    try {
      const Cesium = await this.loadCesium();
      await import("olcs/css/olcs.css");
      const { default: OLCesium } = await import("olcs");
      if (this.destroyed) {
        return;
      }

      const ol3d = new OLCesium({
        map: this.olMap,
        stopOpenLayersEventsPropagation: true,
        time: () => this.sunTime ?? Cesium.JulianDate.now(),
      });
      this.ol3d = ol3d;
      const scene = ol3d.getCesiumScene();
      this.scene = scene;
      this.cesium = Cesium;
      scene.backgroundColor = Cesium.Color.fromCssColorString(GLOBE_COLOR);
      scene.globe.baseColor = Cesium.Color.fromCssColorString(GLOBE_COLOR);
      // Draw the 3D tiles over the globe's terrain surface.
      scene.globe.depthTestAgainstTerrain = false;
      ol3d.setRefresh2DAfterCameraMoveEndOnly(true);
      ol3d.enableAutoRenderLoop();
      scene.preUpdate.addEventListener(() => {
        if (!this.olMap.getView().getAnimating()) {
          return;
        }

        if (Cesium.Matrix4.equals(this.lastCameraMatrix, scene.camera.viewMatrix)) {
          // OL-Cesium may ignore a map update just after it moves the OpenLayers view.
          this.syncCameraFromView();
        } else {
          this.rememberCameraMatrix();
        }
      });
      scene.canvas.addEventListener("pointerdown", this.cancelViewAnimation);
      scene.canvas.addEventListener("wheel", this.cancelViewAnimation, { passive: true });

      this.addHighlight(scene, Cesium);
      this.measurement = new CesiumMeasurement(
        scene,
        Cesium,
        ol3d.getDataSourceDisplay().defaultDataSource.entities,
        HIGHLIGHT_COLOR,
        this.onMeasurementChange,
      );
      this.bindSceneInput(scene, Cesium);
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

  /** Loads Cesium and shares it through the global object that OL-Cesium uses. */
  private async loadCesium(): Promise<CesiumModule> {
    // Vite serves the Cesium assets from a different origin from Django during development.
    Object.assign(globalThis, {
      CESIUM_BASE_URL: new URL(`${import.meta.env.BASE_URL}cesium/`, import.meta.url).href,
    });
    const Cesium = await import("cesium");
    Object.assign(globalThis, { Cesium });
    return Cesium;
  }

  /** Adds terrain to the current scene. The globe stays flat if the request fails. */
  private async loadTerrain(Cesium: CesiumModule, scene: Scene): Promise<void> {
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

  /** Sets up a blue outline for 3D selections when the browser supports it. */
  private addHighlight(scene: Scene, Cesium: CesiumModule) {
    if (!Cesium.PostProcessStageLibrary.isSilhouetteSupported(scene)) {
      return;
    }

    const outline = new Cesium.PostProcessStage({
      fragmentShader: SELECTION_OUTLINE_SHADER,
      uniforms: { color: Cesium.Color.fromCssColorString(HIGHLIGHT_COLOR) },
    });
    outline.enabled = false;
    scene.postProcessStages.add(outline);
    this.selectionOutline = outline;
  }

  /** Connects clicks and pointer moves to the scene and measurement tool. */
  private bindSceneInput(scene: Scene, Cesium: CesiumModule): void {
    const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
    this.clickHandler = handler;
    handler.setInputAction(
      (event: ScreenSpaceEventHandler.PositionedEvent) => this.handleClick(event.position),
      Cesium.ScreenSpaceEventType.LEFT_CLICK,
    );
    handler.setInputAction(
      ({ endPosition }: ScreenSpaceEventHandler.MotionEvent) => this.measurement?.preview(endPosition),
      Cesium.ScreenSpaceEventType.MOUSE_MOVE,
    );
  }

  /**
   * Adds a measurement point or reports the object and ground point at a click.
   *
   * @param position - The clicked point in canvas pixels.
   */
  private handleClick(position: Cartesian2) {
    const Cesium = this.cesium;
    const scene = this.scene;
    const ol3d = this.ol3d;
    if (!Cesium || !scene || !ol3d?.getEnabled()) {
      return;
    }

    if (this.measurement?.handleClick(position)) {
      return;
    }

    const ray = scene.camera.getPickRay(position);
    const picked = scene.pick(position);
    // Prefer the ground so layer details are read below the object.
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

  /** Converts a Cesium position to the OpenLayers view projection. */
  private getLocation(cartesian: Cartesian3, Cesium: CesiumModule): ICesiumLocation {
    const projection = this.olMap.getView().getProjection();
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const coordinate = transform(
      [Cesium.Math.toDegrees(cartographic.longitude), Cesium.Math.toDegrees(cartographic.latitude)],
      "EPSG:4326",
      projection,
    ) as [number, number];
    return { coordinate };
  }

  /**
   * Reads the OpenLayers feature that OL-Cesium attached to the picked object.
   *
   * @returns The original WFS feature if it can be selected at the current zoom, or `null`.
   */
  private readWfsFeature(picked: { primitive?: { olLayer?: Layer; olFeature?: Feature } } | undefined): Feature | null {
    // Tileset features expose a primitive getter instead of this vector pick wrapper.
    const { olLayer, olFeature } = picked && Object.hasOwn(picked, "primitive") ? (picked.primitive ?? {}) : {};
    if (!(olFeature instanceof Feature) || !olLayer?.get("selectable") || !olLayer.getVisible()) {
      return null;
    }

    const zoom = this.olMap.getView().getZoom();
    if (zoom === undefined || zoom <= olLayer.getMinZoom() || zoom > olLayer.getMaxZoom()) {
      return null;
    }

    const clusterMembers: unknown = olFeature.get("layer_id") ? undefined : olFeature.get("features");
    const feature = Array.isArray(clusterMembers) && clusterMembers.length === 1 ? clusterMembers[0] : olFeature;
    if (!(feature instanceof Feature)) {
      return null;
    }

    const layerId = feature.get("layer_id");
    return layerId && layerId === olLayer.get("id") ? feature : null;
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

  /** Finds the Atlas layer that owns a loaded tileset. */
  private findTilesetLayer(tileset: Cesium3DTileset): ILayer | undefined {
    for (const [id, state] of this.tilesets) {
      if (state.tileset === tileset) {
        return this.layers.find((layer) => layer.id === id);
      }
    }

    return undefined;
  }

  /** Draws an outline around the selected object, or clears it when given `null`. */
  private setHighlight(picked: Cesium3DTileFeature | null) {
    if (!this.selectionOutline) {
      return;
    }

    this.selectionOutline.selected = picked ? [picked] : [];
    this.selectionOutline.enabled = Boolean(picked);
    this.scene?.requestRender();
  }

  /**
   * Matches the loaded tilesets to the visible Atlas layers while 3D is active.
   *
   * @remarks
   * The layer ID links a tileset to its layer. A new URL for the same ID replaces
   * the old tileset.
   */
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
      const opacity = Math.min(1, Math.max(0, layer.opacity ?? 1));
      const state = this.tilesets.get(layer.id);
      if (!state) {
        const newState: ITilesetState = { url: layer.url, opacity };
        this.tilesets.set(layer.id, newState);
        void this.loadTileset(layer, newState);
        continue;
      }

      if (state.opacity === opacity) {
        continue;
      }

      state.opacity = opacity;
      if (state.tileset) {
        this.applyTilesetOpacity(state.tileset, opacity, Cesium);
        scene.requestRender();
      }
    }
  }

  private applyTilesetOpacity(tileset: Cesium3DTileset, opacity: number, Cesium: CesiumModule): void {
    tileset.show = opacity > 0;
    tileset.style =
      opacity > 0 && opacity < 1 ? new Cesium.Cesium3DTileStyle({ color: `color('white', ${opacity})` }) : undefined;
  }

  /**
   * Loads the tileset for a visible layer.
   *
   * @remarks
   * The layer or scene can change while the request runs. Only add the result if
   * both still match this request.
   */
  private async loadTileset(layer: ILayer, state: ITilesetState): Promise<void> {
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
      this.applyTilesetOpacity(tileset, state.opacity, Cesium);
      scene.primitives.add(tileset);
      state.tileset = tileset;
      scene.requestRender();
    } catch (error) {
      if (isCurrent()) {
        this.removeTileset(layer.id, state);
        console.error("Could not load the 3D Tiles layer", error);
        this.onMessage?.(`${layer.title} kon niet worden geladen.`);
      }
    }
  }

  /** Drops the layer from the cache and removes its tileset from the scene. */
  private removeTileset(id: string, state: ITilesetState) {
    this.tilesets.delete(id);
    if (state.tileset && this.scene) {
      this.scene.primitives.remove(state.tileset);
      this.scene.requestRender();
    }
  }
}
