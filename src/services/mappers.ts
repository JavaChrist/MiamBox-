import type { DocumentData } from "firebase/firestore";
import type { Category, Cost, Difficulty, Family, FamilyMember, Ingredient, Invitation, MealId, MenuState, Recipe, RecipeMeta, ShoppingState, Step, UserProfile, WeekState } from "@/lib/types";
import { COSTS, DIFFICULTIES } from "@/lib/types";
import { EMPTY_MENU, EMPTY_SHOPPING, MENU_ROLES, MEALS } from "@/lib/types";
import { consolidateShopping } from "@/lib/shopping";

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

function ingredientFrom(value: unknown): Ingredient | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = String(record.name ?? "").trim();
  if (!name) return null;
  return {
    id: String(record.id ?? crypto.randomUUID()),
    name,
    unit: String(record.unit ?? ""),
    quantity: numberOrNull(record.quantity),
  };
}

function stepFrom(value: unknown): Step | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const text = String(record.text ?? "").trim();
  if (!text) return null;
  return { id: String(record.id ?? crypto.randomUUID()), text, restMinutes: numberOrNull(record.restMinutes) };
}

export function profileFrom(data: DocumentData | undefined): UserProfile | null {
  if (!data) return null;
  return {
    email: String(data.email ?? ""),
    displayName: String(data.displayName ?? ""),
    photoURL: String(data.photoURL ?? ""),
    familyId: data.familyId ? String(data.familyId) : null,
    createdAt: Number(data.createdAt ?? 0),
    defaultsCreated: Boolean(data.defaultsCreated),
    seedPrompted: Boolean(data.seedPrompted),
  };
}

export function recipeFrom(id: string, data: DocumentData): Recipe {
  return {
    id,
    ownerId: String(data.ownerId ?? ""),
    familyId: data.familyId ? String(data.familyId) : null,
    shared: Boolean(data.shared),
    title: String(data.title ?? "Sans titre"),
    categoryId: data.categoryId ? String(data.categoryId) : null,
    categoryName: String(data.categoryName ?? ""),
    photoUrl: data.photoUrl ? String(data.photoUrl) : null,
    photoPath: data.photoPath ? String(data.photoPath) : null,
    servings: Math.max(1, Number(data.servings ?? 1) || 1),
    ingredients: Array.isArray(data.ingredients) ? data.ingredients.map(ingredientFrom).filter((item): item is Ingredient => Boolean(item)) : [],
    steps: Array.isArray(data.steps) ? data.steps.map(stepFrom).filter((item): item is Step => Boolean(item)) : [],
    prepMinutes: numberOrNull(data.prepMinutes),
    cookMinutes: numberOrNull(data.cookMinutes),
    restMinutes: numberOrNull(data.restMinutes),
    difficulty: asDifficulty(data.difficulty),
    cost: asCost(data.cost),
    tags: Array.isArray(data.tags) ? data.tags.map((tag) => String(tag)).filter(Boolean) : [],
    meals: Array.isArray(data.meals) ? data.meals.filter((item): item is MealId => MEALS.some((meal) => meal.id === item)) : [],
    createdAt: Number(data.createdAt ?? 0),
    updatedAt: Number(data.updatedAt ?? 0),
  };
}

export function recipeToData(recipe: Omit<Recipe, "id">): DocumentData {
  return { ...recipe };
}

export function categoryFrom(id: string, data: DocumentData): Category {
  return {
    id,
    name: String(data.name ?? ""),
    parentId: data.parentId ? String(data.parentId) : null,
    sortOrder: Number(data.sortOrder ?? 0),
  };
}

function asDifficulty(value: unknown): Difficulty | null {
  return DIFFICULTIES.some((item) => item.id === value) ? (value as Difficulty) : null;
}

function asCost(value: unknown): Cost | null {
  return COSTS.some((item) => item.id === value) ? (value as Cost) : null;
}

export function metaFrom(data: DocumentData | undefined): RecipeMeta {
  return {
    favorite: Boolean(data?.favorite),
    rating: numberOrNull(data?.rating),
    notes: String(data?.notes ?? ""),
  };
}

export function familyFrom(id: string, data: DocumentData): Family {
  return {
    id,
    name: String(data.name ?? "Famille"),
    ownerId: String(data.ownerId ?? ""),
    memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
    createdAt: Number(data.createdAt ?? 0),
  };
}

export function memberFrom(id: string, data: DocumentData): FamilyMember {
  return {
    uid: String(data.uid ?? id),
    email: String(data.email ?? ""),
    displayName: String(data.displayName ?? ""),
    joinedAt: Number(data.joinedAt ?? 0),
  };
}

export function invitationFrom(data: DocumentData): Invitation {
  const status = data.status === "accepted" || data.status === "declined" ? data.status : "pending";
  return {
    familyId: String(data.familyId ?? ""),
    familyName: String(data.familyName ?? "Famille"),
    email: String(data.email ?? ""),
    invitedBy: String(data.invitedBy ?? ""),
    status,
    createdAt: Number(data.createdAt ?? 0),
  };
}

export function menuFrom(data: DocumentData | undefined): MenuState {
  if (!data) return EMPTY_MENU;
  const roles = new Set(MENU_ROLES.map((role) => role.id));
  const items = Array.isArray(data.items)
    ? data.items
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const record = item as Record<string, unknown>;
          const role = String(record.role ?? "autre");
          return {
            recipeId: String(record.recipeId ?? ""),
            role: roles.has(role as MenuState["items"][number]["role"]) ? (role as MenuState["items"][number]["role"]) : "autre",
            people: numberOrNull(record.people),
          };
        })
        .filter((item): item is MenuState["items"][number] => Boolean(item?.recipeId))
    : [];
  const people = Number(data.people ?? 4);
  return { people: Number.isFinite(people) && people > 0 ? people : 4, items };
}

export function shoppingFrom(data: DocumentData | undefined): ShoppingState {
  if (!data) return EMPTY_SHOPPING;
  const items = Array.isArray(data.items)
    ? data.items
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const record = item as Record<string, unknown>;
          const name = String(record.name ?? "").trim();
          if (!name) return null;
          return {
            id: String(record.id ?? record.key ?? name),
            key: String(record.key ?? record.id ?? name),
            name,
            quantity: numberOrNull(record.quantity),
            unit: String(record.unit ?? ""),
            checked: Boolean(record.checked),
            atHome: Boolean(record.atHome),
            manual: Boolean(record.manual),
          };
        })
        .filter((item): item is ShoppingState["items"][number] => Boolean(item))
    : [];
  const source = data.source === "menu" || data.source === "week" || data.source === "manual" ? data.source : null;
  return { label: String(data.label ?? ""), source, updatedAt: Number(data.updatedAt ?? 0), items: consolidateShopping(items) };
}

export function weekFrom(weekStart: string, data: DocumentData | undefined): WeekState {
  const slots: WeekState["slots"] = {};
  const raw = data?.slots;
  if (raw && typeof raw === "object") {
    for (const [date, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const day: WeekState["slots"][string] = {};
      for (const meal of MEALS) {
        const recipeId = (value as Record<string, unknown>)[meal.id];
        if (typeof recipeId === "string") day[meal.id] = recipeId;
      }
      slots[date] = day;
    }
  }
  const people = Number(data?.people ?? 4);
  return { weekStart, people: Number.isFinite(people) && people > 0 ? people : 4, slots };
}
