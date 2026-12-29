import { Geometry } from "ol/geom";
import { ILayer } from "@/types/layer";

export enum ELayerFilterSource {
  Legend = "legend",
  Panel = "panel",
}

export enum EPanelFilterOperator {
  Equals = "equals",
  NotEquals = "notEquals",
  GreaterThan = "greaterThan",
  GreaterThanOrEqual = "greaterThanOrEqual",
  LessThan = "lessThan",
  LessThanOrEqual = "lessThanOrEqual",
  Empty = "empty",
  NotEmpty = "notEmpty",
}

export interface IPanelFilterValue {
  operator: EPanelFilterOperator;
  values: Array<string | number>;
  type?: string;
}

export type GeoStylerLegendFilter = readonly [operator: string, ...operands: unknown[]];
/** GeoServer supplies CQL text, while a GeoStyler legend supplies a structured rule filter. */
export type LegendFilter = string | GeoStylerLegendFilter;

/**
 * Filter state for a single layer.
 *
 * @remarks
 * Panel filters/search and legend filters are mutually exclusive sources for filter generation.
 * When `source` is `ELayerFilterSource.Panel`, `filters` and the structured search values are used and
 * `legendFilters` is ignored. When `source` is `ELayerFilterSource.Legend`, `legendFilters`
 * is used and panel filters/search are cleared.
 */
export interface ILayerFilter {
  filters: {
    [key: string]: IPanelFilterValue;
  };
  searchProperties?: string[];
  searchValue?: string;
  legendFilters: LegendFilter[];
  source: ELayerFilterSource;
}

export interface ICycloView {
  detail: {
    yaw: number;
    pitch: number;
    hFov: number;
  };
}

export interface ILayerFilters {
  // key is layer id
  [key: string]: ILayerFilter;
}

export enum ETimeSliderDisplayMode {
  Period = "period",
  ReferenceDate = "referenceDate",
}

export enum ETimeSliderStepSize {
  Day = "day",
  Month = "month",
  Year = "year",
}

export interface IMapStore {
  layerFilters: ILayerFilters;
  leftSelectedCompareLayerId: string | null;
  rightSelectedCompareLayerId: string | null;
  comparePercentage: number;
  timeSlider: boolean;
  showTimeSliderPanel: boolean;
  selectedTimeSliderLayerId: string | null;
  timeSliderDisplayMode: ETimeSliderDisplayMode;
  timeSliderStartDate: Date | null;
  timeSliderEndDate: Date | null;
  timeSliderMinDate: Date | null;
  timeSliderMaxDate: Date | null;
  timeSliderCapabilitiesLoading: boolean;
  timeSliderCapabilitiesError: string | null;
  timeSliderStepSize: ETimeSliderStepSize;
  timeSliderReferenceDate: Date;
  timeSliderPeriodDates: [Date, Date];
  cycloView: ICycloView | null;
  measuredAreas: Geometry[];
  layers: ILayer[];
  selectedBaseLayer: ILayer | null;
  drawingId: string | null;
}
