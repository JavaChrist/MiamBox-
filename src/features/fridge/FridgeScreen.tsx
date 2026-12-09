import { Plus, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { storeDraft } from "@/lib/recipe-draft";
import { DIET_TAGS } from "@/lib/types";
import { suggestRecipe } from "@/services/assistant";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function FridgeScreen() {
  useTitle("Frigo");
  const navigate = useNavigate();
  const modal = useModal();
  const [draft, setDraft] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const [diets, setDiets] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const add = () => {
    const next = draft.trim();
    if (!next) return;
    setItems((current) => (current.some((item) => item.toLowerCase() === next.toLowerCase()) ? current : [...current, next]));
    setDraft("");
  };

  return (
    <Page title="Que faire avec le frigo ?" lede="Indiquez ce que vous avez. L'assistant propose une recette à relire avant de l'enregistrer." back={{ to: "/recettes", label: "Recettes" }}>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Ingrédient</span>
          <input className={input} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Poulet, carottes, riz…" />
        </label>
        <Button type="submit" variant="secondary" aria-label="Ajouter l'ingrédient">
          <Plus aria-hidden className="size-5" />
        </Button>
      </form>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item}>
              <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-gold-soft px-3" onClick={() => setItems((current) => current.filter((entry) => entry !== item))}>
                {item}
                <X aria-hidden className="size-4" />
                <span className="sr-only">Retirer {item}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {DIET_TAGS.map((tag) => {
          const active = diets.includes(tag);
          return (
            <button key={tag} type="button" aria-pressed={active} className={active ? "rounded-full bg-gold-solid px-3 py-2 text-sm font-semibold text-on-gold" : "rounded-full border border-line px-3 py-2 text-sm"} onClick={() => setDiets((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))}>
              {tag}
            </button>
          );
        })}
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold">Contrainte (facultatif)</span>
        <input className={input} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Pour 4, en moins de 30 minutes…" />
      </label>
      <Button
        type="button"
        disabled={busy || items.length === 0}
        onClick={() => {
          setBusy(true);
          void (async () => {
            try {
              const constraints = [diets.join(", "), note].filter(Boolean).join(". ");
              const recipe = await suggestRecipe(items, constraints);
              storeDraft(recipe);
              navigate("/recettes/nouvelle", { state: { draft: recipe } });
            } catch (error) {
              await modal.error(error);
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        <Sparkles aria-hidden className="size-5" />
        {busy ? "Recherche…" : "Proposer une recette"}
      </Button>
    </Page>
  );
}
