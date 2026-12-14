import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";
import { createApp } from "vue";
import { createPinia } from "pinia";
import PrimeVue from "primevue/config";
import Aura from "@primevue/themes/aura";
import RelatedTableList from "@/components/related-tables/RelatedTableList.vue";
import { useGlobalStore } from "@/stores";
import { EComplexDataDisplay } from "@/types/ConfigType";
import { RESTMethod, SourceType } from "@/types/related-table";
import { createPosition } from "../unit/factories/position.factory";

it.each([
  [SourceType.REST, 200],
  [SourceType.REST, 404],
  [SourceType.OWS, 200],
  [SourceType.OWS, 500],
] as const)("keeps pagination in place and ignores a late %s response (HTTP %i)", async (sourceType, status) => {
  const pageResponse = (firstId: number) => {
    const rows = Array.from({ length: 10 }, (_, index) => ({ id: firstId + index }));
    return Response.json(
      sourceType === SourceType.REST
        ? { results: rows, total: 30 }
        : { features: rows.map((properties) => ({ properties })), numberMatched: 30 },
    );
  };
  const secondPage = Promise.withResolvers<Response>();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(pageResponse(101))
      .mockReturnValueOnce(secondPage.promise)
      .mockResolvedValueOnce(pageResponse(121)),
  );
  const container = document.createElement("div");
  container.style.cssText = "height: 240px; overflow: auto";
  document.body.appendChild(container);
  const app = createApp(RelatedTableList, {
    relatedTableTitle: "Metingen",
    relatedTable: {
      source_type: sourceType,
      source: { url: "https://example.org/" },
      method: RESTMethod.GET,
      list_endpoint: "metingen",
      page_param: "page",
      items_per_page_param: "limit",
      start_page_index: 1,
      total_items_page_property: "total",
      list_property: "results",
      layer_name: "metingen",
      list_cql_filters: [{ key: "code", cql_filter: "code = {{ code }}" }],
      disable_detail_view: true,
    },
    fieldMapping: { code: "code" },
    layerFeature: { code: "1" },
    position: createPosition(),
  });
  app.use(createPinia());
  useGlobalStore().config = { features: {}, style: { complex_data_display: EComplexDataDisplay.POPUP } };
  app.use(PrimeVue, { theme: { preset: Aura } });
  app.directive("tippy", {});
  onTestFinished(() => {
    vi.unstubAllGlobals();
    app.unmount();
    container.remove();
  });
  app.mount(container);

  const next = page.getByRole("button", { name: "Next Page" });
  const thirdPageRow = page.getByRole("cell", { name: "121" });
  await expect.element(next).toBeEnabled();
  container.scrollTop = container.scrollHeight;
  const scrollPosition = container.scrollTop;
  expect(scrollPosition).toBeGreaterThan(0);
  const buttonTop = next.element().getBoundingClientRect().top;
  await next.click();
  expect(container.scrollTop).toBe(scrollPosition);
  expect(next.element().getBoundingClientRect().top).toBe(buttonTop);
  await next.click();
  await expect.element(thirdPageRow).toBeVisible();
  expect(next.element().getBoundingClientRect().top).toBe(buttonTop);

  secondPage.resolve(status === 200 ? pageResponse(111) : new Response(null, { status }));
  await new Promise(requestAnimationFrame);

  expect(thirdPageRow.element()).toBeVisible();
  expect(container).toHaveTextContent("Pagina 3 van 3");
});
