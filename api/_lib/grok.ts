import { readEnvValue } from "../../src/lib/env-value.js";
import { HttpError } from "./http.js";

const SYSTEM = `Tu structures des recettes de cuisine familiales en français.
Réponds uniquement avec un objet JSON de la forme :
{
  "title": "string",
  "categoryName": "une de : Chaudes, Froides, Viande, Poissons, Végétarien, Gibier, Spécialités, Accompagnements, Desserts, Tartes, Gâteaux, Gâteaux de Noël, ou une chaîne vide",
  "servings": 4,
  "prepMinutes": 15,
  "cookMinutes": 30,
  "restMinutes": null,
  "difficulty": "facile",
  "cost": "bon-marche",
  "ingredients": [{ "quantity": 200, "unit": "g", "name": "farine" }],
  "steps": [{ "text": "action" }],
  "tags": ["végétarien"],
  "meals": ["dejeuner", "diner"],
  "notes": ""
}
Règles :
- N'invente pas une quantité précise si elle est absente : quantity vaut null.
- Unités courtes : g, kg, ml, cl, l, c. à s., c. à c., pièce, gousse, tranche, pincée.
- restMinutes est le repos total de la recette, en minutes, ou null. Ne mets pas de repos sur les étapes.
- difficulty : facile, moyen ou difficile.
- cost : bon-marche, moyen ou cher.
- tags uniquement parmi : végétarien, végan, sans gluten, sans lactose, gluten, lactose, œufs, arachides, fruits à coque, soja, poisson, crustacés, céleri, moutarde, sésame, sulfites, lupin, mollusques.
- meals : un ou plusieurs parmi petit-dejeuner, dejeuner, gouter, diner.
  Le petit-déjeuner exclut viande, poisson et gibier. Le goûter est un en-cas sucré, un gâteau, une tarte ou un fruit. Le déjeuner et le dîner sont les plats, entrées et accompagnements. Un gâteau n'est pas un déjeuner.
- notes : seulement une ambiguïté utile, sinon chaîne vide.`;

export const DEFAULT_XAI_MODEL = "grok-4.20-non-reasoning";

export function xaiModel(): string {
  const configured = readEnvValue(process.env.XAI_MODEL);
  if (!configured || configured === "grok-4.7") return DEFAULT_XAI_MODEL;
  return configured;
}

export function xaiKey(): string {
  return readEnvValue(process.env.XAI_API_KEY);
}

function parseModelJson(content: string): unknown {
  const trimmed = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(trimmed) as unknown;
}

const SHOPPING_SYSTEM = `Tu compares des libellés d'une liste de courses.
Réponds uniquement avec un objet JSON : { "groups": [{ "name": "amandes en poudre", "indexes": [0, 2] }] }
- Un groupe réunit le même produit, malgré le pluriel, l'orthographe ou une formule comme « réduit en poudre » ou « ou ».
- N'associe pas deux produits différents, par exemple la farine et le lait, ou des amandes et des noisettes citées seules.
- N'associe pas des lignes dont les unités ne s'additionnent pas, comme des grammes et des centilitres.
- indexes reprend les numéros fournis. name est le libellé le plus court du groupe.
- S'il n'y a rien à fusionner, groups est un tableau vide.`;

async function callModel(key: string, model: string, system: string, user: string, responseFormat: boolean): Promise<Response> {
  const reasoning = !/non-reasoning/i.test(model);
  return fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_completion_tokens: 2048,
      ...(reasoning ? { reasoning_effort: "low" } : {}),
      ...(responseFormat ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user.slice(0, 12000) },
      ],
    }),
    signal: AbortSignal.timeout(50000),
  });
}

export async function askRecipe(user: string): Promise<unknown> {
  const key = xaiKey();
  if (!key) throw new HttpError(503, "Clé xAI manquante sur le serveur.");
  const model = xaiModel();
  let response: Response;
  try {
    response = await callModel(key, model, SYSTEM, user, true);
  } catch (error) {
    console.error("Appel xAI interrompu", model, error);
    throw new HttpError(504, "Délai dépassé.");
  }
  if (response.status === 400) {
    const detail = await response.text();
    console.error("xAI a refusé le format JSON", model, response.status, detail.slice(0, 500));
    try {
      response = await callModel(key, model, SYSTEM, user, false);
    } catch (error) {
      console.error("Second appel xAI interrompu", model, error);
      throw new HttpError(504, "Délai dépassé.");
    }
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Réponse xAI en erreur", model, response.status, detail.slice(0, 500));
    if (response.status === 401 || response.status === 403) throw new HttpError(502, "La clé xAI a été refusée.");
    if (response.status === 404) throw new HttpError(502, "Modèle xAI introuvable. Vérifiez XAI_MODEL.");
    if (response.status === 429) throw new HttpError(429, "L'assistant est saturé. Réessayez dans un instant.");
    throw new HttpError(502, `L'assistant a renvoyé une erreur (${response.status}).`);
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new HttpError(502, "L'assistant n'a renvoyé aucun texte.");
  try {
    return parseModelJson(content);
  } catch (error) {
    console.error("JSON du modèle illisible", error);
    throw new HttpError(502, "L'assistant n'a pas renvoyé une recette lisible.");
  }
}

export async function askShoppingGroups(lines: string): Promise<unknown> {
  const key = xaiKey();
  if (!key) throw new HttpError(503, "Clé xAI manquante sur le serveur.");
  const model = xaiModel();
  let response: Response;
  try {
    response = await callModel(key, model, SHOPPING_SYSTEM, lines, true);
  } catch (error) {
    console.error("Vérification des courses interrompue", model, error);
    throw new HttpError(504, "Délai dépassé.");
  }
  if (!response.ok) {
    if (response.status === 429) throw new HttpError(429, "L'assistant est saturé. Réessayez dans un instant.");
    throw new HttpError(502, "L'assistant n'a pas pu vérifier la liste.");
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new HttpError(502, "L'assistant n'a renvoyé aucun texte.");
  try {
    return parseModelJson(content);
  } catch {
    throw new HttpError(502, "L'assistant n'a pas renvoyé une liste lisible.");
  }
}
