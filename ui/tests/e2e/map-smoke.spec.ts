import { expect, test } from "playwright/test";

const MAP_URL = "/atlas/@126910.00,505834.00,13z/layers=/base=topografische-kaart-grijs";

test.describe("Atlas map smoke", () => {
  test("reaches and operates the map with the keyboard", async ({ page }) => {
    await page.goto(MAP_URL);
    const map = page.getByRole("application", { name: /Interactieve kaart/ });
    await expect(map).toBeVisible();

    await page.keyboard.press("Tab");
    if (await page.getByTestId("app").locator(":scope > .header").isVisible()) {
      const skipLink = page.getByRole("link", { name: "Ga direct naar de kaart" });
      await expect(skipLink).toBeFocused();
      await expect(skipLink).toBeInViewport();
      await page.keyboard.press("Enter");
    }

    await expect(map).toBeFocused();
    await expect.poll(() => map.evaluate((el) => getComputedStyle(el, "::before").borderStyle)).toBe("solid");
    await page.keyboard.press("=");
    await expect(page).toHaveURL(/,14z\//);
    await page.keyboard.press("-");
    await expect(page).toHaveURL(/,13z\//);
    await page.keyboard.press("+");
    await expect(page).toHaveURL(/,14z\//);
    await page.keyboard.press("ArrowRight");
    await expect(page).not.toHaveURL(/@126910\.00,/);

    await page.keyboard.press("Tab");
    await expect(map).not.toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(map).toBeFocused();
  });

  test("focuses an embedded map directly on the first Tab", async ({ page }) => {
    await page.goto(`${MAP_URL}/is_embed=true`);
    const map = page.getByRole("application", { name: /Interactieve kaart/ });
    await expect(map).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(map).toBeFocused();
  });

  test("renders the main map viewer", async ({ page }) => {
    await page.goto(MAP_URL);

    await expect(page.getByTestId("app")).toBeVisible();
    await expect(page.getByTestId("zoom-in-button")).toBeVisible();
    await expect(page.getByTestId("zoom-out-button")).toBeVisible();
    await expect(page.getByTestId("more-options-button")).toBeVisible();
    await expect(page.getByRole("button", { name: "Bekijk kaart in 3D" })).toBeVisible();
  });

  test("opens the more-options menu", async ({ page }) => {
    await page.goto(MAP_URL);

    await page.getByTestId("more-options-button").click();
    await expect(page.getByTestId("more-menu-embed")).toBeVisible();
    await expect(page.getByTestId("more-menu-help")).toBeVisible();
  });

  test("toggles the base-layers panel", async ({ page }) => {
    await page.goto(MAP_URL);

    await page.getByTestId("toggle-base-layers").click();
    await expect(page.locator("#baseLayers")).toBeVisible();
    await expect(page.getByLabel("Geen")).toBeVisible();
  });

  test("opens the layers panel and expands a category", async ({ page }) => {
    await page.goto(MAP_URL);

    await expect(page.locator("#layers")).toBeVisible();

    const firstCategoryToggle = page.locator("#layers .category-wrapper .expand-button").first();
    await expect(firstCategoryToggle).toBeVisible();
    await firstCategoryToggle.click();

    await expect(page.locator("#layers input[type='checkbox']").first()).toBeVisible();
  });

  test("can select a layer and show it in visible layers", async ({ page }) => {
    await page.goto(MAP_URL);

    const firstCategoryToggle = page.locator("#layers .category-wrapper .expand-button").first();
    await expect(firstCategoryToggle).toBeVisible();
    await firstCategoryToggle.click();

    const firstUncheckedLayer = page.locator("#layers input[type='checkbox']:not([disabled]):not(:checked)").first();
    await expect(firstUncheckedLayer).toBeVisible();
    const layerId = await firstUncheckedLayer.getAttribute("id");
    await page.locator(`#layers label[for='${layerId}']`).click();

    await page.getByTestId("toggle-visible-layers").click();
    await expect(page.locator("#visibleLayers")).toBeVisible();
    await expect(page.locator("[data-testid^='visible-layer-close-']").first()).toBeVisible();
  });
});
