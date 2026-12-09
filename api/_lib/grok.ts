import { HttpError } from "./http";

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
  "notes": ""
}
Règles :
- N'invente pas une quantité précise si elle est absente : quantity vaut null.
- Unités courtes : g, kg, ml, cl, l, c. à s., c. à c., pièce, gousse, tranche, pincée.
- restMinutes est le repos total de la recette, en minutes, ou null. Ne mets pas de repos sur les étapes.
- difficulty : facile, moyen ou difficile.
- cost : bon-marche, moyen ou cher.
- tags uniquement parmi : végétarien, végan, sans gluten, sans lactose, gluten, lactose, œufs, arachides, fruits à coque, soja, poisson, crustacés, céleri, moutarde, sésame, sulfites, lupin, mollusques.
- notes : seulement une ambiguïté utile, sinon chaîne vide.`;

export async function askRecipe(user: string): Promise<unknown> {
  const key = process.env.XAI_API_KEY;
  if (!key) throw new HttpError(503, "L'assistant culinaire n'est pas configuré (XAI_API_KEY).");
  const model = process.env.XAI_MODEL || "grok-4.7";
  let response: Response;
  try {
    response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: user.slice(0, 20000) },
        ],
      }),
      signal: AbortSignal.timeout(28000),
    });
  } catch {
    throw new HttpError(502, "L'assistant n'a pas répondu à temps.");
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new HttpError(502, "La clé XAI_API_KEY a été refusée.");
    if (response.status === 404) throw new HttpError(502, "Modèle introuvable. Vérifiez XAI_MODEL.");
    if (response.status === 429) throw new HttpError(429, "L'assistant est saturé. Réessayez dans un instant.");
    throw new HttpError(502, "L'assistant n'a pas pu répondre.");
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new HttpError(502, "L'assistant n'a renvoyé aucun texte.");
  try {
    return JSON.parse(content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim()) as unknown;
  } catch {
    throw new HttpError(502, "L'assistant n'a pas renvoyé une recette lisible.");
  }
}
