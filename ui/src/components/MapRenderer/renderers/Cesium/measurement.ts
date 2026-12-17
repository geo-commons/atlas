import type { Cartesian2, Cartesian3, Entity, EntityCollection, Scene } from "cesium";

type CesiumModule = typeof import("cesium");

const measurementMeters = new Intl.NumberFormat("nl-NL", { style: "unit", unit: "meter", maximumFractionDigits: 1 });

interface IMeasurementResult {
  step: "complete";
  /** The straight-line distance between the two 3D points in metres. */
  distance: number;
  /** The absolute difference in height in metres. */
  heightDifference: number;
}

/**
 * The current step of the measurement tool.
 *
 * @remarks
 * `first` and `second` tell the user which point to click. `complete` includes the result.
 */
export type TCesiumMeasurement = { step: "first" | "second" } | IMeasurementResult;

/** Manages the points, line and label of a measurement in one Cesium scene. */
export class CesiumMeasurement {
  private measuring = false;
  private start: Cartesian3 | undefined;
  private end: Cartesian3 | undefined;
  private graphics: Entity[] = [];
  private tooltip: HTMLDivElement | null = null;
  private previewFrame = 0;
  private readonly removePostRenderListener: () => void;

  constructor(
    private readonly scene: Scene,
    private readonly cesium: CesiumModule,
    private readonly entities: EntityCollection,
    private readonly highlightColor: string,
    private readonly onChange?: (measurement: TCesiumMeasurement | null) => void,
  ) {
    scene.canvas.addEventListener("pointerleave", this.hidePreview);
    this.removePostRenderListener = scene.postRender.addEventListener(() => {
      if (this.end) {
        this.positionTooltip(scene.cartesianToCanvasCoordinates(this.end));
      }
    });
  }

  /**
   * Clears the current measurement and sets the next state of the tool.
   *
   * @param enabled - Whether to start a new measurement.
   */
  setEnabled(enabled: boolean): void {
    for (const entity of this.graphics) {
      this.entities.remove(entity);
    }
    this.graphics = [];
    this.start = undefined;
    this.end = undefined;
    cancelAnimationFrame(this.previewFrame);
    this.tooltip?.remove();
    this.tooltip = null;
    this.measuring = enabled;

    if (enabled) {
      const tooltip = document.createElement("div");
      tooltip.className = "ol-tooltip ol-tooltip-measure cesium-measure-tooltip";
      tooltip.hidden = true;
      this.scene.canvas.parentElement?.appendChild(tooltip);
      this.tooltip = tooltip;
    }
    this.onChange?.(enabled ? { step: "first" } : null);
    this.scene.requestRender();
  }

  /**
   * Uses a click as a measurement point while the tool is taking points.
   *
   * @param pixel - The clicked point in canvas pixels.
   * @returns Whether the tool handled the click, even if it did not hit a point.
   */
  handleClick(pixel: Cartesian2): boolean {
    if (!this.measuring) {
      return false;
    }

    const point = this.pickPoint(pixel);
    if (point) {
      this.addPoint(point, pixel);
    }
    return true;
  }

  /** Updates the live label at most once per frame as the pointer moves. */
  preview(position: Cartesian2): void {
    if (!this.measuring) {
      return;
    }

    cancelAnimationFrame(this.previewFrame);
    // Cesium can reuse the pointer position before the next frame.
    const pixel = this.cesium.Cartesian2.clone(position);
    this.previewFrame = requestAnimationFrame(() => {
      const start = this.start;
      const end = start && this.pickPoint(pixel);
      this.showTooltip(pixel, start && end ? this.getResult(start, end) : undefined);
    });
  }

  /** Clears the measurement and removes its listeners before the scene is freed. */
  destroy(): void {
    this.scene.canvas.removeEventListener("pointerleave", this.hidePreview);
    this.removePostRenderListener();
    this.setEnabled(false);
  }

  /** Finds a point on a 3D object or on the terrain at the given pixel. */
  private pickPoint(pixel: Cartesian2): Cartesian3 | undefined {
    const { scene, cesium } = this;
    const picked = scene.pick(pixel);
    if (picked instanceof cesium.Cesium3DTileFeature || picked?.primitive instanceof cesium.Cesium3DTileset) {
      return scene.pickPositionSupported ? scene.pickPosition(pixel) : undefined;
    }
    const ray = scene.camera.getPickRay(pixel);
    return ray && scene.globe.pick(ray, scene);
  }

  /**
   * Marks the first point, or draws the line and reports the result after the second point.
   *
   * @param position - The point in world coordinates.
   * @param pixel - Where to show the label, in canvas pixels.
   */
  private addPoint(position: Cartesian3, pixel: Cartesian2): void {
    cancelAnimationFrame(this.previewFrame);
    const { start, cesium } = this;
    const color = cesium.Color.fromCssColorString(this.highlightColor);
    const point = {
      pixelSize: 9,
      color,
      outlineColor: cesium.Color.WHITE,
      outlineWidth: 2,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    };
    if (!start) {
      this.start = position;
      this.graphics.push(this.entities.add({ position, point }));
      this.onChange?.({ step: "second" });
      this.showTooltip(pixel);
    } else {
      this.graphics.push(
        this.entities.add({
          position,
          point,
          polyline: {
            positions: [start, position],
            arcType: cesium.ArcType.NONE,
            material: color,
            depthFailMaterial: new cesium.PolylineDashMaterialProperty({ color }),
            width: 3,
          },
        }),
      );
      this.measuring = false;
      this.end = position;
      const result = this.getResult(start, position);
      this.tooltip?.classList.replace("ol-tooltip-measure", "ol-tooltip-static");
      this.showTooltip(pixel, result);
      this.onChange?.(result);
    }
    this.scene.requestRender();
  }

  /** Hides the live label when the pointer leaves the map. A finished label stays visible. */
  private hidePreview = (): void => {
    if (this.measuring) {
      cancelAnimationFrame(this.previewFrame);
      this.positionTooltip(undefined);
    }
  };

  /** Measures a straight line in 3D and the height difference, both in metres. */
  private getResult(start: Cartesian3, end: Cartesian3): IMeasurementResult {
    const { Cartesian3, Cartographic } = this.cesium;
    return {
      step: "complete",
      distance: Cartesian3.distance(start, end),
      heightDifference: Math.abs(Cartographic.fromCartesian(end).height - Cartographic.fromCartesian(start).height),
    };
  }

  /** Shows the result, or tells the user which point to click next. */
  private showTooltip(pixel: Cartesian2, result?: IMeasurementResult): void {
    if (!this.tooltip) {
      return;
    }
    this.tooltip.textContent = result
      ? `3D-afstand: ${measurementMeters.format(result.distance)}\nHoogteverschil: ${measurementMeters.format(result.heightDifference)}`
      : `Klik op het ${this.start ? "tweede" : "eerste"} punt`;
    this.positionTooltip(pixel);
  }

  /** Moves the label to a canvas pixel, or hides it when no pixel is given. */
  private positionTooltip(pixel: Cartesian2 | undefined): void {
    if (!this.tooltip) {
      return;
    }
    this.tooltip.hidden = !pixel;
    if (pixel) {
      this.tooltip.style.left = `${pixel.x}px`;
      this.tooltip.style.top = `${pixel.y}px`;
    }
  }
}
