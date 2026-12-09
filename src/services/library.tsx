import { collection, deleteDoc, doc, onSnapshot, setDoc, type Unsubscribe } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createId } from "@/lib/id";
import type { Category, Recipe, RecipeMeta } from "@/lib/types";
import { EMPTY_META } from "@/lib/types";
import { useAuth } from "./auth";
import { db } from "./firebase";
import { categoryFrom, metaFrom, recipeFrom } from "./mappers";
import { ensureDefaultCategories } from "./profile";
import { clearCategoryRecipes, deleteRecipe, renameCategoryRecipes, saveRecipe, seedExampleRecipes, setRecipeMeta, type RecipeSave } from "./recipe-store";

interface LibraryValue {
  loading: boolean;
  recipes: Recipe[];
  categories: Category[];
  meta: Record<string, RecipeMeta>;
  save: (input: RecipeSave) => Promise<string>;
  remove: (recipe: Recipe) => Promise<void>;
  setMeta: (recipeId: string, patch: Partial<RecipeMeta>) => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  renameCategory: (category: Category, name: string) => Promise<void>;
  removeCategory: (category: Category) => Promise<void>;
  seedExamples: () => Promise<number>;
  recipeById: (id: string) => Recipe | undefined;
}

const LibraryContext = createContext<LibraryValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [own, setOwn] = useState<Recipe[]>([]);
  const [shared, setShared] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meta, setMetaState] = useState<Record<string, RecipeMeta>>({});

  const uid = user?.uid;
  const familyId = profile?.familyId ?? null;

  useEffect(() => {
    if (!uid) return;
    void ensureDefaultCategories(uid).catch(() => undefined);
  }, [uid, profile?.defaultsCreated]);

  useEffect(() => {
    if (!db || !uid) return;
    const unsubs: Unsubscribe[] = [];
    unsubs.push(onSnapshot(collection(db, "users", uid, "recipes"), (snap) => {
      setOwn(snap.docs.map((item) => recipeFrom(item.id, item.data())));
      setLoading(false);
    }));
    unsubs.push(onSnapshot(collection(db, "users", uid, "categories"), (snap) => {
      setCategories(snap.docs.map((item) => categoryFrom(item.id, item.data())).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "fr")));
    }));
    unsubs.push(onSnapshot(collection(db, "users", uid, "meta"), (snap) => {
      const next: Record<string, RecipeMeta> = {};
      for (const item of snap.docs) next[item.id] = metaFrom(item.data());
      setMetaState(next);
    }));
    return () => unsubs.forEach((stop) => stop());
  }, [uid]);

  useEffect(() => {
    if (!db || !familyId) {
      setShared([]);
      return;
    }
    return onSnapshot(collection(db, "families", familyId, "recipes"), (snap) => {
      setShared(snap.docs.map((item) => recipeFrom(item.id, item.data())));
    });
  }, [familyId]);

  const recipes = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const recipe of [...own, ...shared]) {
      const previous = map.get(recipe.id);
      if (!previous || recipe.updatedAt >= previous.updatedAt) map.set(recipe.id, recipe);
    }
    return [...map.values()];
  }, [own, shared]);

  const value = useMemo<LibraryValue>(() => {
    const currentUid = uid ?? "";
    return {
      loading,
      recipes,
      categories,
      meta,
      recipeById: (id) => recipes.find((recipe) => recipe.id === id),
      save: (input) => {
        const existing = input.id ? recipes.find((recipe) => recipe.id === input.id) ?? null : null;
        return saveRecipe(currentUid, familyId, existing, input.id ? meta[input.id] ?? null : null, input);
      },
      remove: (recipe) => deleteRecipe(recipe),
      setMeta: (recipeId, patch) => setRecipeMeta(currentUid, recipeId, patch),
      async addCategory(name) {
        const trimmed = name.trim();
        if (!trimmed) throw new Error("Indiquez un nom de catégorie.");
        if (!db) return;
        const sortOrder = categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 1;
        await setDoc(doc(db, "users", currentUid, "categories", createId()), { name: trimmed, sortOrder });
      },
      async renameCategory(category, name) {
        const trimmed = name.trim();
        if (!trimmed || !db) return;
        await setDoc(doc(db, "users", currentUid, "categories", category.id), { name: trimmed, sortOrder: category.sortOrder });
        await renameCategoryRecipes(currentUid, familyId, category.id, trimmed);
      },
      async removeCategory(category) {
        if (!db) return;
        await clearCategoryRecipes(currentUid, familyId, category.id);
        await deleteDoc(doc(db, "users", currentUid, "categories", category.id));
      },
      seedExamples: () => seedExampleRecipes(currentUid, new Set(recipes.map((recipe) => recipe.id))),
    };
  }, [categories, familyId, loading, meta, recipes, uid]);

  return <LibraryContext value={value}>{children}</LibraryContext>;
}

export function useLibrary(): LibraryValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("useLibrary doit être utilisé dans LibraryProvider");
  return value;
}

export function metaOf(meta: Record<string, RecipeMeta>, id: string): RecipeMeta {
  return meta[id] ?? EMPTY_META;
}
