import type { CesiumWidget, ImageryLayer } from "cesium";
import { computed, shallowReactive, watch, type ShallowRef } from "vue";
import { ELayerTypes, type ILayer } from "@/types/layer";
import type { IMapStore } from "@/types/mapStore";
import { getLayerFilter } from "@/utils/layer-filter-wfs";
import { getWmsTimeParameter } from "@/utils/wms-time";
import { createImageryProvider, type IWmsImageryParameters } from "./imagery";

interface IGlobeImagerySettings {
  layer: ILayer;
  opacity: number;
  sourceKey: string;
  wmsParameters: IWmsImageryParameters;
}

interface IGlobeImageryState {
  controller: AbortController;
  settings: IGlobeImagerySettings;
  imagery?: ImageryLayer;
  message?: string;
}

/**
 * Reads the current source settings so we can reuse the same provider when only the opacity or order changes.
 * @param layer - The visible layer to read.
 * @param mapStore - The map state with the current filters and time.
 * @returns The source settings and the current opacity.
 */
const getImagerySettings = (layer: ILayer, mapStore: IMapStore): IGlobeImagerySettings => {
  const wmsParameters: IWmsImageryParameters = {};
  if (layer.source_type === ELayerTypes.WMS || layer.source_type === ELayerTypes.WMS_WFS) {
    const filter = getLayerFilter(mapStore.layerFilters, layer.id);
    if (filter) {
      wmsParameters.filter = filter;
    }

    const time = getWmsTimeParameter(mapStore, layer.id, layer.is_time_enabled);
    if (time) {
      wmsParameters.time = time;
    }
  }

  const sourceKey = JSON.stringify([
    layer.url,
    layer.source_type,
    layer.name,
    layer.projection,
    layer.format,
    layer.server_style,
    layer.source?.authenticate,
    wmsParameters,
  ]);
  return { layer, opacity: layer.opacity, sourceKey, wmsParameters };
};

/**
 * Keeps Cesium's ground imagery in sync with the visible Atlas layers.
 * @param widget - The current Cesium widget, once it is ready.
 * @param readLayers - Returns visible layers from bottom to top, with the base layer first.
 * @param mapStore - The map state with the current filters and time.
 * @returns The messages for layers that could not be shown in full.
 */
export const useGlobeImagery = (
  widget: ShallowRef<CesiumWidget | undefined>,
  readLayers: () => ILayer[],
  mapStore: IMapStore,
) => {
  const states = shallowReactive(new Map<string, IGlobeImageryState>());
  const layerSettings = computed(() => readLayers().map((layer) => getImagerySettings(layer, mapStore)));
  const messages = computed(() =>
    Array.from(states).flatMap(([id, state]) => (state.message ? [{ id, message: state.message }] : [])),
  );

  watch(
    widget,
    (activeWidget, _previousWidget, onCleanup) => {
      if (!activeWidget || activeWidget.isDestroyed()) {
        return;
      }

      const { imageryLayers, scene } = activeWidget;

      /** Applies the Atlas layer order even when providers finish loading in a different order. */
      const updateOrder = () => {
        const orderedImagery = layerSettings.value.flatMap(({ layer }) => {
          const imagery = states.get(layer.id)?.imagery;
          return imagery ? [imagery] : [];
        });
        if (orderedImagery.every((imagery, index) => imageryLayers.get(index) === imagery)) {
          return;
        }

        for (const imagery of orderedImagery) {
          imageryLayers.raiseToTop(imagery);
        }
      };

      /**
       * Stops a layer from loading and removes any imagery it added to the scene.
       * @param state - The layer to remove.
       */
      const removeImagery = (state: IGlobeImageryState) => {
        state.controller.abort();
        if (state.imagery && !activeWidget.isDestroyed()) {
          imageryLayers.remove(state.imagery);
        }
      };

      /**
       * Loads a provider and adds its imagery if the layer is still active.
       * @param state - The layer to load.
       */
      const loadImagery = async (state: IGlobeImageryState) => {
        const { layer, wmsParameters } = state.settings;
        const { signal } = state.controller;

        try {
          const provider = await createImageryProvider(layer, signal, wmsParameters);
          if (signal.aborted || activeWidget.isDestroyed()) {
            return;
          }
          if (!provider) {
            state.message = `${state.settings.layer.title} is alleen beschikbaar in 2D.`;
            return;
          }

          provider.errorEvent.addEventListener(() => {
            if (!signal.aborted && !activeWidget.isDestroyed()) {
              state.message = `Een deel van ${state.settings.layer.title} kon niet worden geladen.`;
            }
          });
          state.imagery = imageryLayers.addImageryProvider(provider);
          state.imagery.alpha = state.settings.opacity;
          updateOrder();
          scene.requestRender();
        } catch (error) {
          if (!signal.aborted && !activeWidget.isDestroyed()) {
            console.error("Could not load a map layer in 3D", error);
            state.message = `${state.settings.layer.title} kon niet worden geladen.`;
          }
        }
      };

      const stopWatchingLayers = watch(
        layerSettings,
        (settings) => {
          const settingsById = new Map(settings.map((entry) => [entry.layer.id, entry]));
          for (const [id, state] of states) {
            if (settingsById.get(id)?.sourceKey !== state.settings.sourceKey) {
              removeImagery(state);
              states.delete(id);
            }
          }

          for (const entry of settings) {
            const state = states.get(entry.layer.id);
            if (state) {
              state.settings = entry;
              if (state.imagery) {
                state.imagery.alpha = entry.opacity;
              }
            } else {
              const nextState = shallowReactive<IGlobeImageryState>({
                controller: new AbortController(),
                settings: entry,
              });
              states.set(entry.layer.id, nextState);
              void loadImagery(nextState);
            }
          }

          updateOrder();
          scene.requestRender();
        },
        { immediate: true },
      );

      onCleanup(() => {
        stopWatchingLayers();
        for (const state of states.values()) {
          removeImagery(state);
        }
        states.clear();
      });
    },
    { immediate: true },
  );

  return messages;
};
