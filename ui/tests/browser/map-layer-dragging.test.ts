import { expect, it, onTestFinished } from "vitest";
import { page } from "vitest/browser";
import { createApp, h, ref } from "vue";
import { arrayMove } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent, type DragStartEvent } from "@dnd-kit/vue";
import { isSortable } from "@dnd-kit/vue/sortable";
import SortMapLayer from "@/admin/components/SortMapLayer.vue";

it("drags a layer by its handle and renders the reordered rows on drop", async () => {
  const layers = ref([
    { id: 1, title: "Roads" },
    { id: 2, title: "Railways" },
  ]);
  let draggedLayerId: string | number | undefined;
  const reorderLayers = (event: DragEndEvent): void => {
    const { source } = event.operation;
    if (event.canceled || !isSortable(source)) {
      return;
    }

    layers.value = arrayMove(layers.value, source.initialIndex, source.index);
  };

  const dragErrors: unknown[] = [];
  const recordRejection = (event: PromiseRejectionEvent): void => {
    dragErrors.push(event.reason);
  };
  window.addEventListener("unhandledrejection", recordRejection);

  const container = document.createElement("div");
  container.style.width = "300px";
  document.body.appendChild(container);
  const app = createApp({
    render: () =>
      h(
        DragDropProvider,
        {
          onDragStart: (event: DragStartEvent) => {
            draggedLayerId = event.operation.source?.id;
          },
          onDragEnd: reorderLayers,
        },
        () =>
          layers.value.map((layer, index) =>
            h(
              SortMapLayer,
              { key: layer.id, layer, index, group: "transport", categoryId: "transport", showDragHandle: true },
              () =>
                h("span", { "data-testid": "layer-name", style: "display: inline-block; padding: 12px" }, layer.title),
            ),
          ),
      ),
  });
  app.mount(container);
  onTestFinished(() => {
    app.unmount();
    container.remove();
    window.removeEventListener("unhandledrejection", recordRejection);
  });

  const layerNames = page.getByTestId("layer-name");
  const handles = page.getByRole("button", { name: "Sorteer laag" });
  await expect.element(layerNames.first()).toHaveTextContent("Roads");

  await handles.first().dropTo(handles.last());

  expect(draggedLayerId).toBe("transport-1");
  await expect.poll(() => container.querySelector("[data-dnd-dragging]")).toBeNull();
  expect.soft(dragErrors).toEqual([]);
  await expect.poll(() => layerNames.elements().map((element) => element.textContent)).toEqual(["Railways", "Roads"]);
  expect(layers.value.map((layer) => layer.title)).toEqual(["Railways", "Roads"]);
});
