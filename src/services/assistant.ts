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
  const payload = (await response.json().catch(() => ({}))) as { error?: string; recipe?: unknown };
  if (!response.ok) throw new AppError(payload.error || "L'assistant n'a pas pu répondre.");
  return payload as T;
}

export async function extractRecipe(text: string): Promise<RecipeDraft> {
  const result = await postJson<{ recipe: unknown }>("/api/extract", { text });
  return normalizeDraft(result.recipe);
}

export async function suggestRecipe(ingredients: string[], constraints: string): Promise<RecipeDraft> {
  const result = await postJson<{ recipe: unknown }>("/api/suggest", { ingredients, constraints });
  return normalizeDraft(result.recipe);
}

export async function importRecipeUrl(url: string): Promise<RecipeDraft> {
  const result = await postJson<{ recipe: unknown }>("/api/import-url", { url });
  return normalizeDraft(result.recipe);
}
