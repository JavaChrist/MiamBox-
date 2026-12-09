import type { Category, MealId, Recipe } from "./types.js";
import { MEALS } from "./types.js";
import { fold } from "./units.js";

const SWEET_ROOTS = new Set(["section-desserts", "section-patisserie"]);
const MAIN_ROOTS = new Set(["section-entrees", "section-plats", "section-specialites", "section-accompagnements"]);

const ALIASES: Record<string, MealId> = {
  "petit-dejeuner": "petit-dejeuner",
  "petit dejeuner": "petit-dejeuner",
  breakfast: "petit-dejeuner",
  dejeuner: "dejeuner",
  lunch: "dejeuner",
  gouter: "gouter",
  "goûter": "gouter",
  snack: "gouter",
  diner: "diner",
  dinner: "diner",
};

export function parseMeal(value: unknown): MealId | null {
  const key = fold(String(value ?? "")).replace(/\s+/g, "-");
  const spaced = fold(String(value ?? ""));
  if (MEALS.some((meal) => meal.id === key)) return key as MealId;
  return ALIASES[key] ?? ALIASES[spaced] ?? null;
}

export function normalizeMeals(value: unknown): MealId[] {
  const raw = Array.isArray(value) ? value : value ? [value] : [];
  const meals: MealId[] = [];
  for (const item of raw) {
    const meal = parseMeal(item);
    if (meal && !meals.includes(meal)) meals.push(meal);
  }
  return meals;
}

function rootId(categories: Category[], id: string | null): string | null {
  let current = id;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    const node = categories.find((item) => item.id === current);
    if (!node?.parentId) return current;
    current = node.parentId;
  }
  return id;
}

/** Repas explicites, sinon déduits de la section. Le petit-déjeuner n'est jamais deviné pour un plat. */
export function mealsFor(recipe: Pick<Recipe, "meals" | "categoryId" | "categoryName">, categories: Category[]): MealId[] {
  if (recipe.meals.length) return recipe.meals;
  const root = rootId(categories, recipe.categoryId);
  const name = fold(recipe.categoryName);
  if ((root && SWEET_ROOTS.has(root)) || /dessert|patisserie|gateau|tarte|gouter/.test(name)) return ["gouter"];
  if (/petit/.test(name) && /dejeuner/.test(name)) return ["petit-dejeuner"];
  if (root && MAIN_ROOTS.has(root)) return ["dejeuner", "diner"];
  return ["dejeuner", "diner"];
}

export function recipeMatchesMeal(recipe: Pick<Recipe, "meals" | "categoryId" | "categoryName">, categories: Category[], meal: MealId, showAll: boolean): boolean {
  if (showAll) return true;
  return mealsFor(recipe, categories).includes(meal);
}
