import { nextTick, ref } from "vue";
import type { IRelatedTableSelection } from "@/types/related-table";

type FocusTarget = Pick<HTMLElement, "focus">;

export const focusAfterUpdate = async (target?: FocusTarget | null) => {
  await nextTick();
  target?.focus();
};

export const useRelatedTableHistory = () => {
  const history = ref<{ selection: IRelatedTableSelection; button: FocusTarget }[]>([]);

  const openDetails = (selection: IRelatedTableSelection, button: FocusTarget) => {
    history.value.push({ selection, button });
  };

  const returnToDepth = (depth: number) => {
    const [step] = history.value.splice(depth);
    return focusAfterUpdate(step?.button);
  };

  return { history, openDetails, returnToDepth };
};
