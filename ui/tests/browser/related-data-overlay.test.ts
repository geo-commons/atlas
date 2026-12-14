import { expect, it, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createApp, h, ref } from "vue";
import PrimeVue from "primevue/config";
import Aura from "@primevue/themes/aura";
import RelatedDataOverlay from "@/components/related-tables/RelatedDataOverlay.vue";

it("moves the table and scroll controls into the dialog and back without losing state or focus", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const app = createApp({
    setup() {
      const value = ref("Pagina 3");
      return () =>
        h(RelatedDataOverlay, { title: "Metingen" }, () =>
          h("div", { class: "table-viewport", style: "width: 200px; overflow: auto" }, [
            h("input", {
              style: "width: 600px",
              "aria-label": "Tabelstatus",
              value: value.value,
              onInput: (event: Event) => {
                value.value = (event.target as HTMLInputElement).value;
              },
            }),
          ]),
        );
    },
  });
  app.use(PrimeVue, { theme: { preset: Aura } });
  app.directive("tippy", {});
  app.mount(container);
  onTestFinished(() => {
    app.unmount();
    container.remove();
  });

  const input = page.getByRole("textbox", { name: "Tabelstatus" });
  await expect.element(input).toBeVisible();
  const originalInput = input.element();
  const openButton = page.getByRole("button", { name: "Vergroot tabel Metingen" });
  await openButton.click();
  const dialog = page.getByRole("dialog", { name: "Metingen" });
  await expect.element(dialog).toBeVisible();
  await expect.poll(() => dialog.element().contains(originalInput)).toBe(true);
  const scrollRight = { name: "Scroll tabel naar rechts" };
  const scrollLeft = dialog.getByRole("button", { name: "Scroll tabel naar links" });
  await expect.element(scrollLeft).toBeDisabled();
  await dialog.getByRole("button", scrollRight).click();
  await expect.element(scrollLeft).toBeEnabled();
  await input.fill("Pagina 4");

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(input).toHaveValue("Pagina 4");
  expect(input.element()).toBe(originalInput);
  await expect.element(openButton).toHaveFocus();
  await expect.element(page.getByRole("button", scrollRight)).toBeVisible();
});
