import { normalizeDraft } from "@/lib/recipe-draft";
import type { RecipeDraft } from "@/lib/types";
import { AppError } from "./errors";
import { requireAuth } from "./firebase";

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const user = requireAuth().currentUser;
  if (!user) throw new AppError("Connectez-vous pour utiliser l'assistant.");
  const token = await user.getIdToken();
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AppError("L'assistant est injoignable. Vérifiez la connexion.");
  }
  const text = await response.text();
  let payload: { error?: unknown } = {};
  let parsed = false;
  if (text) {
    try {
      payload = JSON.parse(text) as { error?: unknown };
      parsed = true;
    } catch {
      parsed = false;
    }
  }
  if (!response.ok) {
    if (!parsed && response.status === 500) throw new AppError("Le serveur de l'application est en panne (erreur 500).");
    throw new AppError(messageFromServer(response, payload));
  }
  return payload as T;
}

function messageFromServer(response: Response, payload: { error?: unknown }): string {
  const error = payload.error;
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  if (response.status === 504 || response.status === 408) return "Délai dépassé.";
  return "Le serveur n'a pas répondu correctement.";
}

export async function extractRecipe(text: string): Promise<RecipeDraft> {
  const result = await postJson<{ recipe: unknown }>("/api/extract", { text });
  return normalizeDraft(result.recipe);
}

export async function suggestRecipe(ingredients: string[], constraints: string): Promise<RecipeDraft> {
  const result = await postJson<{ recipe: unknown }>("/api/suggest", { ingredients, constraints });
  return normalizeDraft(result.recipe);
}

export async function reviewShopping(items: { name: string; quantity: number | null; unit: string }[]): Promise<{ name: string; indexes: number[] }[]> {
  const result = await postJson<{ groups: { name: string; indexes: number[] }[] }>("/api/review-shopping", { items });
  return Array.isArray(result.groups) ? result.groups : [];
}

export async function importRecipeUrl(url: string): Promise<RecipeDraft> {
  const result = await postJson<{ recipe: unknown }>("/api/import-url", { url });
  return normalizeDraft(result.recipe);
}
