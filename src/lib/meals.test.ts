import { describe, expect, it } from "vitest";
import { mealsFor, recipeMatchesMeal } from "./meals";
import type { Category, Recipe } from "./types";

const categories: Category[] = [
  { id: "section-plats", name: "Plats", parentId: null, sortOrder: 0 },
  { id: "section-plats-viande", name: "Viande", parentId: "section-plats", sortOrder: 0 },
  { id: "section-desserts", name: "Desserts", parentId: null, sortOrder: 1 },
];

function recipe(partial: Partial<Recipe>): Recipe {
  return {
    id: "r",
    ownerId: "u",
    familyId: null,
    shared: false,
    title: "Plat",
    categoryId: "section-plats-viande",
    categoryName: "Viande",
    photoUrl: null,
    photoPath: null,
    servings: 4,
    ingredients: [],
    steps: [],
    prepMinutes: null,
    cookMinutes: null,
    restMinutes: null,
    difficulty: null,
    cost: null,
    tags: [],
    meals: [],
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

describe("filtre des repas", () => {
  it("garde la viande hors du petit-déjeuner et du goûter", () => {
    const meat = recipe({});
    expect(recipeMatchesMeal(meat, categories, "petit-dejeuner", false)).toBe(false);
    expect(recipeMatchesMeal(meat, categories, "gouter", false)).toBe(false);
    expect(recipeMatchesMeal(meat, categories, "dejeuner", false)).toBe(true);
    expect(recipeMatchesMeal(meat, categories, "diner", false)).toBe(true);
  });

  it("range un dessert au goûter, et respecte un repas explicite", () => {
    const cake = recipe({ categoryId: "section-desserts", categoryName: "Desserts", title: "Gâteau" });
    expect(mealsFor(cake, categories)).toEqual(["gouter"]);
    expect(recipeMatchesMeal(cake, categories, "dejeuner", false)).toBe(false);
    const breakfast = recipe({ meals: ["petit-dejeuner"] });
    expect(recipeMatchesMeal(breakfast, categories, "petit-dejeuner", false)).toBe(true);
    expect(recipeMatchesMeal(breakfast, categories, "petit-dejeuner", true)).toBe(true);
  });
});
