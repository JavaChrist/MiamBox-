import { createId } from "./id.js";
import { legacySectionId, SECTION_NAMES, sectionName } from "./sections.js";
import { normalizeMeals } from "./meals.js";
import { COSTS, DIFFICULTIES, KNOWN_TAGS, type Cost, type Difficulty, type Ingredient, type RecipeDraft, type Step } from "./types.js";
import { fold, parseIngredientLine } from "./units.js";

function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function minutesOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return Math.round(value);
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
  }
  return null;
}

function clampServings(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(asString(value).replace(",", "."));
  if (!Number.isFinite(parsed) || parsed < 1) return 4;
  return Math.min(200, Math.round(parsed));
}

export function matchCategory(name: string): string {
  const folded = fold(name);
  if (!folded) return "";
  const legacy = legacySectionId(name);
  if (legacy) return sectionName(legacy) || name.slice(0, 80);
  const found = SECTION_NAMES.find((section) => fold(section) === folded);
  return found ?? name.slice(0, 80);
}

function asDifficulty(value: unknown): Difficulty {
  const text = fold(asString(value));
  const found = DIFFICULTIES.find((item) => item.id === text || fold(item.label) === text);
  return found?.id ?? "facile";
}

function asCost(value: unknown): Cost {
  const text = fold(asString(value));
  if (text === "bon marche" || text === "bon-marche") return "bon-marche";
  const found = COSTS.find((item) => item.id === text || fold(item.label) === text);
  return found?.id ?? "bon-marche";
}

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const known = new Map(KNOWN_TAGS.map((tag) => [fold(tag), tag]));
  const tags: string[] = [];
  for (const item of value) {
    const label = asString(item).slice(0, 32);
    if (!label) continue;
    const match = known.get(fold(label));
    const next = match ?? label;
    if (!tags.some((tag) => fold(tag) === fold(next))) tags.push(next);
    if (tags.length >= 12) break;
  }
  return tags;
}

function normalizeIngredient(value: unknown): Ingredient | null {
  if (typeof value === "string") {
    const parsed = parseIngredientLine(value);
    return parsed.name ? parsed : null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = asString(record.name);
  if (!name) return null;
  const quantity = record.quantity == null || record.quantity === "" ? null : Number(String(record.quantity).replace(",", "."));
  return {
    id: asString(record.id) || createId(),
    name: name.slice(0, 120),
    unit: asString(record.unit).slice(0, 24),
    quantity: quantity != null && Number.isFinite(quantity) ? quantity : null,
  };
}

function normalizeStep(value: unknown): Step | null {
  if (typeof value === "string") {
    const text = value.trim();
    return text ? { id: createId(), text: text.slice(0, 800), restMinutes: null } : null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const text = asString(record.text);
  if (!text) return null;
  return {
    id: asString(record.id) || createId(),
    text: text.slice(0, 800),
    restMinutes: minutesOrNull(record.restMinutes),
  };
}

export function normalizeDraft(input: unknown): RecipeDraft {
  const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const ingredients = Array.isArray(source.ingredients)
    ? source.ingredients.map(normalizeIngredient).filter((item): item is Ingredient => Boolean(item)).slice(0, 80)
    : [];
  const rawSteps = Array.isArray(source.steps)
    ? source.steps.map(normalizeStep).filter((item): item is Step => Boolean(item)).slice(0, 40)
    : [];
  const stepRest = rawSteps.reduce((sum, step) => sum + (step.restMinutes ?? 0), 0);
  const steps = rawSteps.map((step) => ({ ...step, restMinutes: null }));
  return {
    title: asString(source.title).slice(0, 160) || "Recette importée",
    categoryName: matchCategory(asString(source.categoryName)),
    servings: clampServings(source.servings),
    prepMinutes: minutesOrNull(source.prepMinutes),
    cookMinutes: minutesOrNull(source.cookMinutes),
    restMinutes: minutesOrNull(source.restMinutes) ?? (stepRest > 0 ? stepRest : null),
    difficulty: asDifficulty(source.difficulty),
    cost: asCost(source.cost),
    ingredients,
    steps,
    tags: normalizeTags(source.tags),
    meals: normalizeMeals(source.meals),
    notes: asString(source.notes).slice(0, 1000),
  };
}

export function parseIsoDuration(value: string | undefined | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!match) return null;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  if (!days && !hours && !minutes && !seconds) return null;
  return days * 1440 + hours * 60 + minutes + Math.round(seconds / 60);
}

export function parseYield(value: unknown): number {
  if (typeof value === "number") return clampServings(value);
  if (Array.isArray(value)) return parseYield(value[0]);
  const text = asString(value);
  const match = text.match(/\d+(?:[.,]\d+)?/);
  return match ? clampServings(Number(match[0].replace(",", "."))) : 4;
}

function stepFromInstruction(value: unknown): Step[] {
  if (typeof value === "string") {
    const text = value.trim();
    return text ? [{ id: createId(), text, restMinutes: null }] : [];
  }
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const type = String(record["@type"] ?? "").toLowerCase();
  if (type === "howtosection" && Array.isArray(record.itemListElement)) {
    return record.itemListElement.flatMap(stepFromInstruction);
  }
  if (Array.isArray(record.itemListElement)) return record.itemListElement.flatMap(stepFromInstruction);
  const text = asString(record.text);
  return text ? [{ id: createId(), text, restMinutes: null }] : [];
}

export function instructionsToSteps(value: unknown): Step[] {
  if (Array.isArray(value)) return value.flatMap(stepFromInstruction).slice(0, 40);
  return stepFromInstruction(value).slice(0, 40);
}

export function findRecipeNode(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  const type = record["@type"];
  const types = (Array.isArray(type) ? type : [type]).map((item) => String(item).toLowerCase());
  if (types.some((item) => item === "recipe" || item.endsWith("/recipe"))) return record;
  if (record["@graph"]) return findRecipeNode(record["@graph"]);
  return null;
}

export function jsonLdToDraft(node: Record<string, unknown>): RecipeDraft | null {
  const title = asString(node.name);
  if (!title) return null;
  const ingredientValues = Array.isArray(node.recipeIngredient) ? node.recipeIngredient : [];
  const ingredients = ingredientValues.map((item) => parseIngredientLine(asString(item))).filter((item) => item.name);
  const steps = instructionsToSteps(node.recipeInstructions);
  if (!ingredients.length && !steps.length) return null;
  const category = node.recipeCategory;
  const categoryName = Array.isArray(category) ? asString(category[0]) : asString(category);
  return normalizeDraft({
    title,
    categoryName,
    servings: parseYield(node.recipeYield),
    prepMinutes: parseIsoDuration(asString(node.prepTime)),
    cookMinutes: parseIsoDuration(asString(node.cookTime)),
    ingredients,
    steps,
    tags: [],
    notes: asString(node.description).slice(0, 500),
  });
}

export const DRAFT_KEY = "miambox-draft";

export function storeDraft(draft: RecipeDraft): void {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function readDraft(): RecipeDraft | null {
  const raw = sessionStorage.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    return normalizeDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  sessionStorage.removeItem(DRAFT_KEY);
}
