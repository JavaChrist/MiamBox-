import { describe, expect, it } from "vitest";
import { extractJsonLd, looksLikeBlockedPage } from "./jsonld";
import { findRecipeNode, jsonLdToDraft } from "./recipe-draft";

const MARMITON_PAGE = `<!doctype html><html><head>
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
  {"@type":"WebPage","name":"Escalopes"},
  {"@type":"Recipe","name":"ESCALOPES DE POULET GRILLEES AUX POIRES","recipeYield":"6 personnes","prepTime":"PT10M","cookTime":"PT20M","recipeCategory":"Plat principal",
   "recipeIngredient":["4 escalopes de poulet","2 poires","1 c. à s. d'huile"],
   "recipeInstructions":[{"@type":"HowToStep","text":"Faire griller les escalopes."},{"@type":"HowToStep","text":"Ajouter les poires."}]}
]}
</script>
</head><body>recette</body></html>`;

describe("import Marmiton via schema.org", () => {
  it("lit la recette JSON-LD sans passer par l'assistant", () => {
    const blocks = extractJsonLd(MARMITON_PAGE);
    const node = findRecipeNode(blocks[0]);
    const draft = node ? jsonLdToDraft(node) : null;
    expect(draft?.title).toBe("ESCALOPES DE POULET GRILLEES AUX POIRES");
    expect(draft?.servings).toBe(6);
    expect(draft?.prepMinutes).toBe(10);
    expect(draft?.cookMinutes).toBe(20);
    expect(draft?.ingredients).toHaveLength(3);
    expect(draft?.steps.map((step) => step.text)).toEqual(["Faire griller les escalopes.", "Ajouter les poires."]);
  });

  it("reconnaît une page d'interstitiel", () => {
    expect(looksLikeBlockedPage("<html>Just a moment...</html>")).toBe(true);
    expect(looksLikeBlockedPage(MARMITON_PAGE)).toBe(false);
  });
});
