import { describe, expect, it } from "vitest";
import { formatAmount, formatDuration, formatNumber } from "./format";
import { isKnownSection, reorderSiblings, sectionOptions } from "./sections";
import { menuTotals, scaledLines, type PlannedRecipe } from "./menu";
import { jsonLdToDraft, parseIsoDuration } from "./recipe-draft";
import { buildShoppingList } from "./shopping";
import type { Category, Recipe } from "./types";
import { mergeIngredients, nameKey, parseIngredientLine } from "./units";

function recipe(partial: Partial<Recipe> & Pick<Recipe, "id" | "title">): Recipe {
  return {
    ownerId: "u",
    familyId: null,
    shared: false,
    categoryId: null,
    categoryName: "Plats",
    photoUrl: null,
    photoPath: null,
    servings: 4,
    ingredients: [],
    steps: [],
    prepMinutes: 10,
    cookMinutes: 20,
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

describe("quantités", () => {
  it("fusionne les masses et choisit l'unité lisible", () => {
    const merged = mergeIngredients([
      { name: "farine", quantity: 200, unit: "g" },
      { name: "Farine", quantity: 0.3, unit: "kg" },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.quantity).toBeCloseTo(500);
    expect(merged[0]?.unit).toBe("g");
  });

  it("fusionne les cuillères et les pluriels", () => {
    expect(nameKey("œufs")).toBe(nameKey("oeuf"));
    const merged = mergeIngredients([
      { name: "huile", quantity: 1, unit: "c. à s." },
      { name: "huile", quantity: 3, unit: "c. à c." },
    ]);
    expect(merged[0]?.quantity).toBe(2);
    expect(merged[0]?.unit).toBe("c. à s.");
  });

  it("ne mélange pas des unités incompatibles", () => {
    const merged = mergeIngredients([
      { name: "lait", quantity: 20, unit: "cl" },
      { name: "lait", quantity: 200, unit: "g" },
    ]);
    expect(merged).toHaveLength(2);
  });

  it("lit une ligne d'ingrédient", () => {
    const flour = parseIngredientLine("200 g de farine");
    expect(flour.quantity).toBe(200);
    expect(flour.unit).toBe("g");
    expect(flour.name).toBe("farine");
    const pepper = parseIngredientLine("1/2 c. à c. de poivre");
    expect(pepper.quantity).toBeCloseTo(0.5);
    expect(pepper.unit).toBe("c. à c.");
    expect(pepper.name).toBe("poivre");
    expect(parseIngredientLine("sel").name).toBe("sel");
    expect(parseIngredientLine("sel").quantity).toBeNull();
  });

  it("formate les nombres et les durées", () => {
    expect(formatNumber(1.5)).toBe("1,5");
    expect(formatNumber(200)).toBe("200");
    expect(formatAmount(1200, "g")).toBe("1,2 kg");
    expect(formatAmount(4, "pièce")).toBe("4 pièces");
    expect(formatAmount(1.5, "c. à s.")).toBe("1,5 c. à s.");
    expect(formatAmount(0.67, "pincée")).toBe("1 pincée");
    expect(formatDuration(90)).toBe("1 h 30 min");
    expect(formatDuration(45)).toBe("45 min");
  });
});

describe("menu et courses", () => {
  const tarte = recipe({
    id: "tarte",
    title: "Tarte",
    servings: 4,
    prepMinutes: 25,
    cookMinutes: 40,
    steps: [{ id: "s", text: "Repos", restMinutes: 30 }],
    ingredients: [{ id: "i", quantity: 200, unit: "g", name: "farine" }],
  });
  const salade = recipe({
    id: "salade",
    title: "Salade",
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 0,
    ingredients: [{ id: "j", quantity: 100, unit: "g", name: "farine" }],
  });

  it("additionne les temps et met les quantités à l'échelle", () => {
    const entries: PlannedRecipe[] = [
      { recipe: tarte, role: "dessert", people: 8 },
      { recipe: salade, role: "entree", people: 2 },
    ];
    expect(menuTotals(entries)).toEqual({ prep: 35, cook: 40, rest: 30 });
    const lines = scaledLines(entries);
    const merged = mergeIngredients(lines);
    expect(merged[0]?.quantity).toBeCloseTo(500);
    expect(merged[0]?.unit).toBe("g");
  });

  it("additionne un article déjà saisi à la main avec celui des recettes", () => {
    const list = buildShoppingList(
      [{ name: "farine", quantity: 200, unit: "g" }],
      [
        {
          id: "m",
          key: "manual:m",
          name: "Farine",
          quantity: 50,
          unit: "g",
          checked: false,
          atHome: false,
          manual: true,
        },
      ],
      "Menu",
      "menu",
    );
    const flour = list.items.filter((item) => item.name.toLowerCase() === "farine");
    expect(flour).toHaveLength(1);
    expect(flour[0]?.quantity).toBe(250);
    expect(flour[0]?.unit).toBe("g");
  });

  it("retient les articles déjà à la maison", () => {
    const first = buildShoppingList([{ name: "beurre", quantity: 40, unit: "g" }], [], "Menu", "menu");
    const hidden = first.items.map((item) => (item.name === "beurre" ? { ...item, atHome: true } : item));
    const next = buildShoppingList(
      [
        { name: "beurre", quantity: 80, unit: "g" },
        { name: "farine", quantity: 100, unit: "g" },
      ],
      hidden,
      "Menu",
      "menu",
    );
    expect(next.items.find((item) => item.name === "beurre")?.atHome).toBe(true);
    expect(next.items.find((item) => item.name === "farine")?.atHome).toBe(false);
  });
});

describe("sections", () => {
  const tree: Category[] = [
    { id: "plats", name: "Plats", parentId: null, sortOrder: 0 },
    { id: "viande", name: "Viande", parentId: "plats", sortOrder: 0 },
    { id: "gibier", name: "Gibier", parentId: "viande", sortOrder: 0 },
  ];

  it("liste les sections profondes avec leur filiation", () => {
    expect(sectionOptions(tree).map((option) => option.label)).toEqual(["Plats", "Plats · Viande", "Plats · Viande · Gibier"]);
    expect(isKnownSection(tree, "gibier")).toBe(true);
    expect(isKnownSection(tree, "section-d-un-autre")).toBe(false);
    expect(isKnownSection(tree, null)).toBe(false);
  });

  it("réordonne une section parmi ses voisines", () => {
    const siblings = [
      { id: "a", name: "Entrées" },
      { id: "b", name: "Plats" },
      { id: "c", name: "Desserts" },
    ];
    expect(reorderSiblings(siblings, "b", -1)?.map((item) => item.id)).toEqual(["b", "a", "c"]);
    expect(reorderSiblings(siblings, "a", -1)).toBeNull();
    expect(reorderSiblings(siblings, "c", 1)).toBeNull();
  });
});

describe("import", () => {
  it("lit une durée ISO et un bloc schema.org", () => {
    expect(parseIsoDuration("PT1H30M")).toBe(90);
    expect(parseIsoDuration("PT45M")).toBe(45);
    const draft = jsonLdToDraft({
      "@type": "Recipe",
      name: "Gratin",
      recipeYield: "6 personnes",
      prepTime: "PT20M",
      cookTime: "PT40M",
      recipeCategory: "Accompagnements",
      recipeIngredient: ["200 g de pommes de terre", "sel"],
      recipeInstructions: [{ "@type": "HowToStep", text: "Faire cuire." }],
    });
    expect(draft?.title).toBe("Gratin");
    expect(draft?.servings).toBe(6);
    expect(draft?.prepMinutes).toBe(20);
    expect(draft?.categoryName).toBe("Accompagnements");
    expect(draft?.ingredients[0]?.name).toBe("pommes de terre");
    expect(draft?.steps[0]?.text).toBe("Faire cuire.");
  });
});
