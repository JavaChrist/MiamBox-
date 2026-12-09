export const DIET_TAGS = ["végétarien", "végan", "sans gluten", "sans lactose"] as const;

export const ALLERGEN_TAGS = [
  "gluten",
  "lactose",
  "œufs",
  "arachides",
  "fruits à coque",
  "soja",
  "poisson",
  "crustacés",
  "céleri",
  "moutarde",
  "sésame",
  "sulfites",
  "lupin",
  "mollusques",
] as const;

export const KNOWN_TAGS = [...DIET_TAGS, ...ALLERGEN_TAGS];

export const DIFFICULTIES = [
  { id: "facile", label: "Facile" },
  { id: "moyen", label: "Moyen" },
  { id: "difficile", label: "Difficile" },
] as const;

export const COSTS = [
  { id: "bon-marche", label: "Bon marché" },
  { id: "moyen", label: "Moyen" },
  { id: "cher", label: "Cher" },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number]["id"];
export type Cost = (typeof COSTS)[number]["id"];

export const UNIT_SUGGESTIONS = ["g", "kg", "ml", "cl", "l", "c. à s.", "c. à c.", "pièce", "gousse", "tranche", "pincée", "sachet"];

export type MenuRole = "entree" | "plat" | "dessert" | "autre";

export const MENU_ROLES: { id: MenuRole; label: string }[] = [
  { id: "entree", label: "Entrée" },
  { id: "plat", label: "Plat" },
  { id: "dessert", label: "Dessert" },
  { id: "autre", label: "Autre" },
];

export interface Ingredient {
  id: string;
  quantity: number | null;
  unit: string;
  name: string;
}

export interface Step {
  id: string;
  text: string;
  restMinutes: number | null;
}

export interface Recipe {
  id: string;
  ownerId: string;
  familyId: string | null;
  shared: boolean;
  title: string;
  categoryId: string | null;
  categoryName: string;
  photoUrl: string | null;
  photoPath: string | null;
  servings: number;
  ingredients: Ingredient[];
  steps: Step[];
  prepMinutes: number | null;
  cookMinutes: number | null;
  restMinutes: number | null;
  difficulty: Difficulty | null;
  cost: Cost | null;
  tags: string[];
  meals: MealId[];
  createdAt: number;
  updatedAt: number;
}

export interface RecipeMeta {
  favorite: boolean;
  rating: number | null;
  notes: string;
}

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

export interface UserProfile {
  email: string;
  displayName: string;
  photoURL: string;
  familyId: string | null;
  createdAt: number;
  defaultsCreated: boolean;
  seedPrompted: boolean;
}

export interface Family {
  id: string;
  name: string;
  ownerId: string;
  memberIds: string[];
  createdAt: number;
}

export interface FamilyMember {
  uid: string;
  email: string;
  displayName: string;
  joinedAt: number;
}

export interface Invitation {
  familyId: string;
  familyName: string;
  email: string;
  invitedBy: string;
  status: "pending" | "accepted" | "declined";
  createdAt: number;
}

export interface MenuItem {
  recipeId: string;
  role: MenuRole;
  people: number | null;
}

export interface MenuState {
  people: number;
  items: MenuItem[];
}

export type MealId = "petit-dejeuner" | "dejeuner" | "gouter" | "diner";

export const MEALS: { id: MealId; label: string }[] = [
  { id: "petit-dejeuner", label: "Petit-déjeuner" },
  { id: "dejeuner", label: "Déjeuner" },
  { id: "gouter", label: "Goûter" },
  { id: "diner", label: "Dîner" },
];

export interface WeekState {
  weekStart: string;
  people: number;
  slots: Record<string, Partial<Record<MealId, string | null>>>;
}

export interface ShoppingItem {
  id: string;
  key: string;
  name: string;
  quantity: number | null;
  unit: string;
  checked: boolean;
  atHome: boolean;
  manual: boolean;
}

export interface ShoppingState {
  label: string;
  source: "menu" | "week" | "manual" | null;
  updatedAt: number;
  items: ShoppingItem[];
}

export interface RecipeDraft {
  title: string;
  categoryName: string;
  servings: number;
  prepMinutes: number | null;
  cookMinutes: number | null;
  restMinutes: number | null;
  difficulty: Difficulty;
  cost: Cost;
  ingredients: Ingredient[];
  steps: Step[];
  tags: string[];
  meals: MealId[];
  notes: string;
}

export const EMPTY_META: RecipeMeta = { favorite: false, rating: null, notes: "" };
export const EMPTY_MENU: MenuState = { people: 4, items: [] };
export const EMPTY_SHOPPING: ShoppingState = { label: "", source: null, updatedAt: 0, items: [] };

export function emptyWeek(weekStart: string): WeekState {
  return { weekStart, people: 4, slots: {} };
}
