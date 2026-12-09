import { formatDuration } from "./format";
import type { MenuRole, MenuState, Recipe, WeekState } from "./types";
import { MEALS } from "./types";
import { scaleQuantity, type MergeLine } from "./units";

export interface PlannedRecipe {
  recipe: Recipe;
  role: MenuRole;
  people: number;
}

const ROLE_LABEL: Record<MenuRole, string> = {
  entree: "Entrée",
  plat: "Plat",
  dessert: "Dessert",
  autre: "Autre",
};

const SERVICE_ORDER: MenuRole[] = ["entree", "plat", "dessert", "autre"];

export function restMinutes(recipe: Recipe): number {
  if (recipe.restMinutes != null && recipe.restMinutes > 0) return recipe.restMinutes;
  return recipe.steps.reduce((sum, step) => sum + (step.restMinutes ?? 0), 0);
}

export function menuTotals(entries: PlannedRecipe[]): { prep: number; cook: number; rest: number } {
  return entries.reduce(
    (totals, entry) => {
      totals.prep += entry.recipe.prepMinutes ?? 0;
      totals.cook += entry.recipe.cookMinutes ?? 0;
      totals.rest += restMinutes(entry.recipe);
      return totals;
    },
    { prep: 0, cook: 0, rest: 0 },
  );
}

function leadTime(entry: PlannedRecipe): number {
  return (entry.recipe.cookMinutes ?? 0) + restMinutes(entry.recipe);
}

export function suggestedSteps(entries: PlannedRecipe[]): string[] {
  const ranked = [...entries].sort((a, b) => leadTime(b) - leadTime(a) || SERVICE_ORDER.indexOf(a.role) - SERVICE_ORDER.indexOf(b.role));
  return ranked.map((entry, index) => {
    const details = [
      entry.recipe.prepMinutes ? `préparation ${formatDuration(entry.recipe.prepMinutes)}` : null,
      entry.recipe.cookMinutes ? `cuisson ${formatDuration(entry.recipe.cookMinutes)}` : null,
      restMinutes(entry.recipe) ? `repos ${formatDuration(restMinutes(entry.recipe))}` : null,
    ].filter((part): part is string => Boolean(part));
    const suffix = details.length ? ` — ${details.join(", ")}` : "";
    return `${index + 1}. ${entry.recipe.title} (${ROLE_LABEL[entry.role]})${suffix}`;
  });
}

export function serviceLine(entries: PlannedRecipe[]): string {
  const parts = SERVICE_ORDER.map((role) => {
    const names = entries.filter((entry) => entry.role === role).map((entry) => entry.recipe.title);
    if (!names.length) return null;
    return `${ROLE_LABEL[role].toLowerCase()} : ${names.join(", ")}`;
  }).filter((part): part is string => Boolean(part));
  return parts.length ? `À table — ${parts.join(" · ")}` : "";
}

export function plannedFromMenu(menu: MenuState, recipes: Recipe[]): PlannedRecipe[] {
  return menu.items.flatMap((item) => {
    const recipe = recipes.find((candidate) => candidate.id === item.recipeId);
    if (!recipe) return [];
    return [{ recipe, role: item.role, people: item.people ?? menu.people }];
  });
}

export function plannedFromWeek(week: WeekState, recipes: Recipe[]): PlannedRecipe[] {
  const entries: PlannedRecipe[] = [];
  for (const day of Object.values(week.slots)) {
    for (const meal of MEALS) {
      const recipeId = day[meal.id];
      if (!recipeId) continue;
      const recipe = recipes.find((candidate) => candidate.id === recipeId);
      if (recipe) entries.push({ recipe, role: "autre", people: week.people });
    }
  }
  return entries;
}

export function scaledLines(entries: PlannedRecipe[]): MergeLine[] {
  const lines: MergeLine[] = [];
  for (const entry of entries) {
    const base = entry.recipe.servings || 1;
    const factor = entry.people / base;
    for (const ingredient of entry.recipe.ingredients) {
      if (!ingredient.name.trim()) continue;
      lines.push({
        name: ingredient.name,
        unit: ingredient.unit,
        quantity: scaleQuantity(ingredient.quantity, factor),
      });
    }
  }
  return lines;
}
