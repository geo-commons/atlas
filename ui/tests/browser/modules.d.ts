declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const component: DefineComponent;
  export default component;
}

declare module "vitest/browser" {
  export { page, userEvent } from "@vitest/browser/context";
}
