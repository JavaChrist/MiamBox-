import { collection, deleteDoc, doc, onSnapshot, setDoc, type Unsubscribe } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createId } from "@/lib/id";
import { reorderSiblings } from "@/lib/sections";
import type { Category, Recipe, RecipeMeta } from "@/lib/types";
import { EMPTY_META } from "@/lib/types";
import { useAuth } from "./auth";
import { db } from "./firebase";
import { categoryFrom, metaFrom, recipeFrom } from "./mappers";
import { ensureBook } from "./profile";
import { reportStoreStatus } from "./store-status";
import { deleteRecipe, moveCategoryRecipes, renameCategoryRecipes, saveRecipe, seedExampleRecipes, setRecipeMeta, type RecipeSave, type RecipeSaveResult } from "./recipe-store";

interface LibraryValue {
  loading: boolean;
  recipes: Recipe[];
  categories: Category[];
  meta: Record<string, RecipeMeta>;
  save: (input: RecipeSave) => Promise<RecipeSaveResult>;
  remove: (recipe: Recipe) => Promise<void>;
  setMeta: (recipeId: string, patch: Partial<RecipeMeta>) => Promise<void>;
  addSection: (name: string, parentId: string | null) => Promise<void>;
  renameSection: (section: Category, name: string) => Promise<void>;
  removeSection: (section: Category) => Promise<void>;
  moveSection: (section: Category, direction: -1 | 1) => Promise<void>;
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
    void ensureBook(uid).catch(() => undefined);
  }, [uid, profile?.defaultsCreated]);

  useEffect(() => {
    if (!db || !uid) return;
    const unsubs: Unsubscribe[] = [];
    const fail = (error: unknown) => {
      reportStoreStatus(error);
      setLoading(false);
    };
    unsubs.push(onSnapshot(collection(db, "users", uid, "recipes"), (snap) => {
      reportStoreStatus(null);
      setOwn(snap.docs.map((item) => recipeFrom(item.id, item.data())));
      setLoading(false);
    }, fail));
    unsubs.push(onSnapshot(collection(db, "users", uid, "categories"), (snap) => {
      reportStoreStatus(null);
      setCategories(snap.docs.map((item) => categoryFrom(item.id, item.data())).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "fr")));
    }, fail));
    unsubs.push(onSnapshot(collection(db, "users", uid, "meta"), (snap) => {
      reportStoreStatus(null);
      const next: Record<string, RecipeMeta> = {};
      for (const item of snap.docs) next[item.id] = metaFrom(item.data());
      setMetaState(next);
    }, fail));
    return () => unsubs.forEach((stop) => stop());
  }, [uid]);

  useEffect(() => {
    if (!db || !familyId) {
      setShared([]);
      return;
    }
    return onSnapshot(
      collection(db, "families", familyId, "recipes"),
      (snap) => {
        reportStoreStatus(null);
        setShared(snap.docs.map((item) => recipeFrom(item.id, item.data())));
      },
      (error) => reportStoreStatus(error),
    );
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
      async addSection(name, parentId) {
        const trimmed = name.trim();
        if (!trimmed) throw new Error("Indiquez un nom de section.");
        if (!db) return;
        const siblings = categories.filter((section) => section.parentId === parentId);
        const sortOrder = siblings.reduce((max, section) => Math.max(max, section.sortOrder), 0) + 1;
        await setDoc(doc(db, "users", currentUid, "categories", createId()), { name: trimmed, parentId, sortOrder });
      },
      async renameSection(section, name) {
        const trimmed = name.trim();
        if (!trimmed || !db) return;
        await setDoc(doc(db, "users", currentUid, "categories", section.id), { name: trimmed, parentId: section.parentId, sortOrder: section.sortOrder });
        await renameCategoryRecipes(currentUid, familyId, section.id, trimmed);
      },
      async removeSection(section) {
        if (!db) return;
        const parent = categories.find((item) => item.id === section.parentId) ?? null;
        await moveCategoryRecipes(
          currentUid,
          familyId,
          section.id,
          parent ? { categoryId: parent.id, categoryName: parent.name } : { categoryId: null, categoryName: "Sans section" },
        );
        for (const child of categories.filter((item) => item.parentId === section.id)) {
          await setDoc(doc(db, "users", currentUid, "categories", child.id), { name: child.name, parentId: section.parentId, sortOrder: child.sortOrder });
        }
        await deleteDoc(doc(db, "users", currentUid, "categories", section.id));
      },
      async moveSection(section, direction) {
        if (!db) return;
        const database = db;
        const siblings = [...categories.filter((item) => item.parentId === section.parentId)].sort(
          (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "fr"),
        );
        const next = reorderSiblings(siblings, section.id, direction);
        if (!next) return;
        await Promise.all(next.map((entry, order) => setDoc(doc(database, "users", currentUid, "categories", entry.id), { sortOrder: order }, { merge: true })));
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
