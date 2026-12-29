import { describe, expect, it, vi } from "vitest";
import { useRelatedTableHistory } from "@/composables/useRelatedTableHistory";

describe("useRelatedTableHistory", () => {
  it.each([0, 1])("restores the original row button when returning to depth %i", async (depth) => {
    const { history, openDetails, returnToDepth } = useRelatedTableHistory();
    const buttons = [{ focus: vi.fn() }, { focus: vi.fn() }];
    const selection = { label: "Address", title: "Address", relatedTableId: 1, item: {} };
    for (const button of buttons) openDetails(selection, button);

    const restored = returnToDepth(depth);
    expect(history.value).toHaveLength(depth);
    expect(buttons[depth].focus).not.toHaveBeenCalled();
    await restored;
    expect(buttons[depth].focus).toHaveBeenCalledOnce();
    expect(buttons[1 - depth].focus).not.toHaveBeenCalled();
  });
});
