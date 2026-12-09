import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { collection, deleteDoc, doc, getDocs, setDoc, writeBatch, type DocumentData } from "firebase/firestore";
import { storageNotReady, STORAGE_NOT_READY_MESSAGE } from "@/lib/auth-errors";
import { createId } from "@/lib/id";
import { compressImage } from "@/lib/image";
import { SEED_RECIPES } from "@/lib/seed";
import type { Cost, Difficulty, Ingredient, Recipe, RecipeMeta, Step } from "@/lib/types";
import { AppError } from "./errors";
import { requireBucket, requireDb } from "./firebase";
import { recipeToData } from "./mappers";

export interface RecipeSaveResult {
  id: string;
  photoNotice: string | null;
}

export interface RecipeSave {
  id?: string;
  title: string;
  categoryId: string | null;
  categoryName: string;
  servings: number;
  ingredients: Ingredient[];
  steps: Step[];
  prepMinutes: number | null;
  cookMinutes: number | null;
  restMinutes: number | null;
  difficulty: Difficulty | null;
  cost: Cost | null;
  tags: string[];
  shared: boolean;
  photoFile: File | null;
  removePhoto: boolean;
  notes: string;
}

function recipeRef(ownerId: string, familyId: string | null, shared: boolean, id: string) {
  const db = requireDb();
  if (shared && familyId) return doc(db, "families", familyId, "recipes", id);
  return doc(db, "users", ownerId, "recipes", id);
}

function photoPathFor(ownerId: string, familyId: string | null, shared: boolean, id: string): string {
  return shared && familyId ? `families/${familyId}/photos/${id}.jpg` : `users/${ownerId}/photos/${id}.jpg`;
}

async function uploadPhoto(path: string, blob: Blob): Promise<string> {
  const storageRef = ref(requireBucket(), path);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  return getDownloadURL(storageRef);
}

async function removePhoto(path: string | null): Promise<void> {
  if (!path) return;
  try {
    await deleteObject(ref(requireBucket(), path));
  } catch {
    /* La photo est déjà absente, ou l'appareil est hors ligne. */
  }
}

async function fileToJpeg(file: File): Promise<Blob> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new AppError("L'envoi de la photo nécessite une connexion.");
  }
  return compressImage(file);
}

export async function saveRecipe(uid: string, familyId: string | null, existing: Recipe | null, meta: RecipeMeta | null, input: RecipeSave): Promise<RecipeSaveResult> {
  const title = input.title.trim();
  if (!title) throw new AppError("Donnez un titre à la recette.");
  if (!input.ingredients.some((item) => item.name.trim())) throw new AppError("Ajoutez au moins un ingrédient.");
  if (!input.steps.some((item) => item.text.trim())) throw new AppError("Ajoutez au moins une étape.");
  const servings = Math.max(1, Math.round(input.servings) || 1);
  const id = input.id ?? createId();
  const ownerId = existing?.ownerId ?? uid;
  const isOwner = ownerId === uid;
  if (existing && !isOwner && !existing.shared) throw new AppError("Cette recette ne vous appartient pas.");

  const wantsShared = isOwner ? input.shared && Boolean(familyId) : Boolean(existing?.shared);
  if (input.shared && isOwner && !familyId) throw new AppError("Créez ou rejoignez une famille avant de partager une recette.");
  const targetFamily = wantsShared ? existing?.familyId ?? familyId : null;
  const now = Date.now();

  let photoUrl = input.removePhoto ? null : existing?.photoUrl ?? null;
  let photoPath = input.removePhoto ? null : existing?.photoPath ?? null;
  let photoNotice: string | null = null;
  const keepPreviousPhoto = () => {
    photoNotice = `${STORAGE_NOT_READY_MESSAGE} La recette est enregistrée sans la nouvelle photo.`;
    if (!input.removePhoto) {
      photoUrl = existing?.photoUrl ?? null;
      photoPath = existing?.photoPath ?? null;
    }
  };
  if (input.removePhoto && existing?.photoPath) await removePhoto(existing.photoPath);

  try {
    if (input.photoFile) {
      const blob = await fileToJpeg(input.photoFile);
      const path = photoPathFor(ownerId, targetFamily, wantsShared, id);
      photoUrl = await uploadPhoto(path, blob);
      if (photoPath && photoPath !== path) await removePhoto(photoPath);
      photoPath = path;
    } else if (existing && existing.shared !== wantsShared && photoUrl && photoPath) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        throw new AppError("Déplacer la photo nécessite une connexion.");
      }
      const response = await fetch(photoUrl);
      if (!response.ok) throw new AppError("La photo actuelle n'a pas pu être relue.");
      const path = photoPathFor(ownerId, targetFamily, wantsShared, id);
      photoUrl = await uploadPhoto(path, await response.blob());
      await removePhoto(photoPath);
      photoPath = path;
    }
  } catch (error) {
    if (!storageNotReady(error)) throw error;
    console.error("Photo non envoyée, Storage indisponible", error);
    keepPreviousPhoto();
  }

  const data = recipeToData({
    ownerId,
    familyId: wantsShared ? targetFamily : null,
    shared: wantsShared,
    title,
    categoryId: input.categoryId,
    categoryName: input.categoryName.trim(),
    photoUrl,
    photoPath,
    servings,
    ingredients: input.ingredients
      .filter((item) => item.name.trim())
      .map((item) => ({ ...item, name: item.name.trim(), unit: item.unit.trim() })),
    steps: input.steps
      .filter((item) => item.text.trim())
      .map((item) => ({ ...item, text: item.text.trim(), restMinutes: null })),
    prepMinutes: input.prepMinutes && input.prepMinutes > 0 ? Math.round(input.prepMinutes) : null,
    cookMinutes: input.cookMinutes && input.cookMinutes > 0 ? Math.round(input.cookMinutes) : null,
    restMinutes: input.restMinutes && input.restMinutes > 0 ? Math.round(input.restMinutes) : null,
    difficulty: input.difficulty,
    cost: input.cost,
    tags: [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))].slice(0, 12),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  });

  await setDoc(recipeRef(ownerId, targetFamily, wantsShared, id), data);
  if (existing && existing.shared !== wantsShared) {
    await deleteDoc(recipeRef(existing.ownerId, existing.familyId, existing.shared, id));
  }

  const notes = input.notes.trim();
  if (notes !== (meta?.notes ?? "")) {
    await setDoc(doc(requireDb(), "users", uid, "meta", id), { notes }, { merge: true });
  }
  return { id, photoNotice };
}

export async function deleteRecipe(recipe: Recipe): Promise<void> {
  await removePhoto(recipe.photoPath);
  await deleteDoc(recipeRef(recipe.ownerId, recipe.familyId, recipe.shared, recipe.id));
}

export async function setRecipeMeta(uid: string, recipeId: string, patch: Partial<RecipeMeta>): Promise<void> {
  await setDoc(doc(requireDb(), "users", uid, "meta", recipeId), patch, { merge: true });
}

async function rewriteCategory(uid: string, familyId: string | null, categoryId: string, patch: { categoryId: string | null; categoryName: string } | { categoryName: string }): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  let count = 0;
  const apply = (docs: { id: string; data: () => DocumentData; ref: ReturnType<typeof doc> }[]) => {
    for (const item of docs) {
      if (item.data().categoryId !== categoryId || item.data().ownerId !== uid) continue;
      batch.update(item.ref, { ...patch, updatedAt: Date.now() });
      count += 1;
    }
  };
  const own = await getDocs(collection(db, "users", uid, "recipes"));
  apply(own.docs);
  if (familyId) {
    const shared = await getDocs(collection(db, "families", familyId, "recipes"));
    apply(shared.docs);
  }
  if (count) await batch.commit();
}

export async function renameCategoryRecipes(uid: string, familyId: string | null, categoryId: string, name: string): Promise<void> {
  await rewriteCategory(uid, familyId, categoryId, { categoryName: name });
}

export async function clearCategoryRecipes(uid: string, familyId: string | null, categoryId: string): Promise<void> {
  await rewriteCategory(uid, familyId, categoryId, { categoryId: null, categoryName: "Sans section" });
}

export async function moveCategoryRecipes(
  uid: string,
  familyId: string | null,
  categoryId: string,
  next: { categoryId: string | null; categoryName: string },
): Promise<void> {
  await rewriteCategory(uid, familyId, categoryId, next);
}

export async function seedExampleRecipes(uid: string, existingIds: Set<string>): Promise<number> {
  const db = requireDb();
  const categories = await getDocs(collection(db, "users", uid, "categories"));
  const byName = new Map(categories.docs.map((item) => [String(item.data().name), item.id]));
  let created = 0;
  for (const seed of SEED_RECIPES) {
    if (existingIds.has(seed.id)) continue;
    const now = Date.now();
    const { id, notes, ...draft } = seed;
    await setDoc(doc(db, "users", uid, "recipes", id), {
      ...draft,
      ownerId: uid,
      familyId: null,
      shared: false,
      categoryId: byName.get(draft.categoryName) ?? null,
      photoUrl: null,
      photoPath: null,
      createdAt: now,
      updatedAt: now,
    });
    if (notes) await setDoc(doc(db, "users", uid, "meta", id), { notes, favorite: false, rating: null }, { merge: true });
    created += 1;
  }
  return created;
}

export async function moveOwnedFamilyRecipesToPrivate(uid: string, familyId: string): Promise<void> {
  const db = requireDb();
  const shared = await getDocs(collection(db, "families", familyId, "recipes"));
  for (const item of shared.docs) {
    const data = item.data();
    if (data.ownerId !== uid) continue;
    let photoUrl = data.photoUrl ? String(data.photoUrl) : null;
    let photoPath = data.photoPath ? String(data.photoPath) : null;
    if (photoUrl && photoPath) {
      try {
        const response = await fetch(photoUrl);
        if (response.ok) {
          const path = photoPathFor(uid, null, false, item.id);
          photoUrl = await uploadPhoto(path, await response.blob());
          await removePhoto(photoPath);
          photoPath = path;
        }
      } catch (error) {
        if (!storageNotReady(error)) throw error;
        console.error("Photo non déplacée, Storage indisponible", error);
      }
    }
    await setDoc(doc(db, "users", uid, "recipes", item.id), {
      ...data,
      shared: false,
      familyId: null,
      photoUrl,
      photoPath,
      updatedAt: Date.now(),
    });
    await deleteDoc(item.ref);
  }
}

export async function deleteRemainingFamilyRecipes(familyId: string): Promise<void> {
  const shared = await getDocs(collection(requireDb(), "families", familyId, "recipes"));
  for (const item of shared.docs) {
    const path = item.data().photoPath ? String(item.data().photoPath) : null;
    await removePhoto(path);
    await deleteDoc(item.ref);
  }
}
