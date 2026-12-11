import { findRecipeNode, jsonLdToDraft, normalizeDraft } from "../../src/lib/recipe-draft.js";
import { askRecipe, askShoppingGroups } from "./grok.js";
import { HttpError } from "./http.js";
import { extractJsonLd, fetchPublicPage, htmlToText } from "./page.js";
import { requireUser } from "./user.js";

function asRecord(body: unknown): Record<string, unknown> {
  if (typeof body === "string") {
    try {
      return asRecord(JSON.parse(body) as unknown);
    } catch {
      return {};
    }
  }
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

export async function extractAction(authorization: string | undefined, body: unknown): Promise<{ recipe: ReturnType<typeof normalizeDraft> }> {
  await requireUser(authorization);
  const text = String(asRecord(body).text ?? "");
  if (text.trim().length < 20) throw new HttpError(400, "Le texte est trop court pour en tirer une recette.");
  return { recipe: normalizeDraft(await askRecipe(`Extrais la recette suivante, sans rien inventer :\n\n${text.slice(0, 20000)}`)) };
}

export async function suggestAction(authorization: string | undefined, body: unknown): Promise<{ recipe: ReturnType<typeof normalizeDraft> }> {
  await requireUser(authorization);
  const record = asRecord(body);
  const ingredients = Array.isArray(record.ingredients) ? record.ingredients.map((item) => String(item).trim()).filter(Boolean).slice(0, 40) : [];
  if (!ingredients.length) throw new HttpError(400, "Indiquez au moins un ingrédient.");
  const constraints = String(record.constraints ?? "").slice(0, 500);
  const prompt = `Propose une seule recette familiale française qui utilise surtout ces ingrédients : ${ingredients.join(", ")}.
Tu peux ajouter sel, poivre, huile, eau, beurre ou des basiques de placard, et les lister.
${constraints ? `Contraintes : ${constraints}` : ""}
Donne des quantités réalistes pour le nombre de personnes annoncé.`;
  return { recipe: normalizeDraft(await askRecipe(prompt)) };
}

export async function importUrlAction(authorization: string | undefined, body: unknown): Promise<{ recipe: ReturnType<typeof normalizeDraft> }> {
  await requireUser(authorization);
  const url = String(asRecord(body).url ?? "");
  const html = await fetchPublicPage(url);
  for (const block of extractJsonLd(html)) {
    const node = findRecipeNode(block);
    if (!node) continue;
    const draft = jsonLdToDraft(node);
    if (draft) return { recipe: draft };
  }
  const text = htmlToText(html);
  if (text.length < 40) throw new HttpError(422, "La page ne contient pas de recette lisible.");
  return { recipe: normalizeDraft(await askRecipe(`La page ne contenait pas de JSON-LD Recipe. Extrais la recette de ce texte :\n\n${text}`)) };
}

export async function reviewShoppingAction(authorization: string | undefined, body: unknown): Promise<{ groups: { name: string; indexes: number[] }[] }> {
  await requireUser(authorization);
  const raw = asRecord(body).items;
  const items = Array.isArray(raw) ? raw.slice(0, 80) : [];
  const lines = items
    .map((item, index) => {
      const record = asRecord(item);
      const name = String(record.name ?? "").trim();
      if (!name) return "";
      const quantity = record.quantity == null ? "" : String(record.quantity);
      const unit = String(record.unit ?? "").trim();
      return `${index}. ${quantity} ${unit} ${name}`.replace(/\s+/g, " ").trim();
    })
    .filter(Boolean);
  if (lines.length < 2) return { groups: [] };
  const result = asRecord(await askShoppingGroups(lines.join("\n")));
  const groups = Array.isArray(result.groups) ? result.groups : [];
  return {
    groups: groups
      .map((group) => {
        const record = asRecord(group);
        const indexes = Array.isArray(record.indexes) ? record.indexes.map(Number).filter((index) => Number.isInteger(index)) : [];
        return { name: String(record.name ?? "").trim(), indexes };
      })
      .filter((group) => group.name && group.indexes.length >= 2),
  };
}
