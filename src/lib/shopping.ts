import { createId } from "./id";
import type { ShoppingItem, ShoppingState } from "./types";
import { canonicalUnit, mergeIngredients, type MergeLine } from "./units";

export function buildShoppingList(
  lines: MergeLine[],
  previous: ShoppingItem[],
  label: string,
  source: ShoppingState["source"],
): ShoppingState {
  const merged = mergeIngredients(lines);
  const generatedKeys = new Set(merged.map((line) => line.key));
  const atHome = new Set(previous.filter((item) => item.atHome).map((item) => item.key));
  const checked = new Set(previous.filter((item) => item.checked).map((item) => item.key));

  const generated: ShoppingItem[] = merged
    .filter((line) => !atHome.has(line.key))
    .map((line) => ({
      id: line.key,
      key: line.key,
      name: line.name,
      quantity: line.quantity,
      unit: line.unit,
      checked: checked.has(line.key),
      atHome: false,
      manual: false,
    }));

  const manual = previous.filter((item) => item.manual && !item.atHome && !generatedKeys.has(item.key));
  const remembered = previous.filter((item) => item.atHome && generatedKeys.has(item.key));

  return {
    label,
    source,
    updatedAt: Date.now(),
    items: [...generated, ...manual, ...remembered],
  };
}

export function addManualItem(state: ShoppingState, name: string, quantity: number | null, unit: string): ShoppingState {
  const id = createId();
  const item: ShoppingItem = {
    id,
    key: `manual:${id}`,
    name: name.trim(),
    quantity,
    unit: canonicalUnit(unit),
    checked: false,
    atHome: false,
    manual: true,
  };
  return {
    ...state,
    label: state.label || "Liste personnelle",
    source: state.source ?? "manual",
    updatedAt: Date.now(),
    items: [...state.items, item],
  };
}

export function visibleItems(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((item) => !item.atHome);
}
