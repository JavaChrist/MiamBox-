import { createId } from "./id";
import type { ShoppingItem, ShoppingState } from "./types";
import { canonicalUnit, mergeIngredients, mergeKey, type MergeLine } from "./units";

/** Une ligne par article et par famille d'unités. Les quantités compatibles s'additionnent. */
export function consolidateShopping(items: ShoppingItem[]): ShoppingItem[] {
  const groups = new Map<string, ShoppingItem[]>();
  const order: string[] = [];
  for (const item of items) {
    const bucket = item.atHome ? "home" : "buy";
    const key = `${bucket}|${mergeKey(item.name, item.unit)}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)?.push(item);
  }
  return order.flatMap((key) => {
    const group = groups.get(key);
    if (!group?.length) return [];
    const [line] = mergeIngredients(group.map((item) => ({ name: item.name, quantity: item.quantity, unit: item.unit })));
    if (!line) return [];
    const atHome = group[0]?.atHome ?? false;
    return [
      {
        id: atHome ? `home:${line.key}` : line.key,
        key: line.key,
        name: line.name,
        quantity: line.quantity,
        unit: line.unit,
        checked: group.every((item) => item.checked),
        atHome,
        manual: group.every((item) => item.manual),
      },
    ];
  });
}

export function buildShoppingList(
  lines: MergeLine[],
  previous: ShoppingItem[],
  label: string,
  source: ShoppingState["source"],
): ShoppingState {
  const manualLines = previous.filter((item) => item.manual && !item.atHome);
  const merged = mergeIngredients([
    ...lines,
    ...manualLines.map((item) => ({ name: item.name, quantity: item.quantity, unit: item.unit })),
  ]);
  const fromRecipes = new Set(mergeIngredients(lines).map((line) => line.key));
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
      manual: !fromRecipes.has(line.key),
    }));

  const remembered = previous.filter((item) => item.atHome && (generatedKeys.has(item.key) || generatedKeys.has(mergeKey(item.name, item.unit))));

  return {
    label,
    source,
    updatedAt: Date.now(),
    items: consolidateShopping([...generated, ...remembered]),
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
    items: consolidateShopping([...state.items, item]),
  };
}

function unitFamily(unit: string): string {
  const key = mergeKey("article", unit);
  return key.slice(key.indexOf("|") + 1);
}

/** Applique les groupes proposés par l'assistant. Les unités incompatibles restent séparées. */
export function applyShoppingReview(items: ShoppingItem[], visible: ShoppingItem[], groups: { name: string; indexes: number[] }[]): ShoppingItem[] {
  const renamed = items.map((item) => ({ ...item }));
  for (const group of groups) {
    const picked = [...new Set(group.indexes)]
      .filter((index) => Number.isInteger(index) && index >= 0 && index < visible.length)
      .map((index) => visible[index])
      .filter((item): item is ShoppingItem => Boolean(item) && !item.atHome);
    if (picked.length < 2) continue;
    if (new Set(picked.map((item) => unitFamily(item.unit))).size > 1) continue;
    const name = group.name.trim().slice(0, 80);
    if (!name) continue;
    const ids = new Set(picked.map((item) => item.id));
    for (const item of renamed) {
      if (ids.has(item.id)) item.name = name;
    }
  }
  return consolidateShopping(renamed);
}

export function visibleItems(items: ShoppingItem[]): ShoppingItem[] {
  return items.filter((item) => !item.atHome);
}
