import { createPinia, setActivePinia } from "pinia";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createApp } from "vue";
import PrimeVue from "openvue/config";
import ListPanel from "@/components/ListPanel.vue";
import { EPanelFilterOperator } from "@/types/mapStore";
import { useMapStore } from "@/stores/map_store";
import { createLayer } from "../unit/factories/layer.factory";

const layer = createLayer({
  id: "id_scholen",
  name: "topp:scholen",
  title: "Scholen",
  url: "http://localhost/geoserver/wfs",
  is_time_enabled: false,
});

const jsonResponse = (features: Array<{ id: string; properties: Record<string, unknown> }>) =>
  ({
    ok: true,
    json: async () => ({ features }),
  }) as Response;

const mountFilteredEmptyList = async (reload: () => Promise<Response>) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("FILTER")) return jsonResponse([]);
      return reload();
    }),
  );

  const pinia = createPinia();
  setActivePinia(pinia);
  useMapStore("focus-test").updateFiltersForLayer(layer.id, {
    plaatsnaam: { operator: EPanelFilterOperator.Equals, values: ["Middenbeemster"] },
  });

  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = createApp(ListPanel, {
    mapId: "focus-test",
    layer,
    titleTemplate: "**{{ naam }}**",
    shortDescriptionTemplate: "{{ plaats }}",
  });
  app.use(pinia);
  app.use(PrimeVue);
  app.mount(container);
  onTestFinished(() => {
    app.unmount();
    container.remove();
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps focus in the panel without taking it back when a slow reload finishes", async () => {
  const reload = Promise.withResolvers<Response>();
  await mountFilteredEmptyList(() => reload.promise);

  const clearFilters = page.getByRole("button", { name: "Verwijder filters" });
  await expect.element(clearFilters).toBeVisible();
  clearFilters.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("button", { name: "Scholen sluiten" })).toHaveFocus();

  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  const expand = page.getByRole("button", { name: "Paneel vergroten" });
  await expect.element(expand).toHaveFocus();
  reload.resolve(jsonResponse([{ id: "1", properties: { naam: "School", plaats: "Amsterdam" } }]));
  await expect.element(page.getByRole("searchbox")).toBeVisible();
  await expect.element(expand).toHaveFocus();
});

it("matches a search across a formatted title and its description", async () => {
  await mountFilteredEmptyList(async () =>
    jsonResponse([
      { id: "1", properties: { naam: "School", plaats: "Amsterdam" } },
      { id: "2", properties: { naam: "School", plaats: "Utrecht" } },
    ]),
  );
  await page.getByRole("button", { name: "Verwijder filters" }).click();
  await page.getByRole("searchbox").fill("School Amsterdam");
  await expect.element(page.getByRole("option", { name: "School Amsterdam" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "School Utrecht" })).not.toBeInTheDocument();
});

it("moves focus to the close button when reloading the list fails", async () => {
  await mountFilteredEmptyList(async () => ({ ok: false, statusText: "Server Error" }) as Response);

  const clearFilters = page.getByRole("button", { name: "Verwijder filters" });
  await expect.element(clearFilters).toBeVisible();
  await clearFilters.click();

  await expect.element(page.getByRole("alert")).toHaveTextContent("De lijst kon niet worden geladen.");
  await expect.element(page.getByRole("button", { name: "Scholen sluiten" })).toHaveFocus();
});
