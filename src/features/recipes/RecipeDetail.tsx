import { ChefHat, Clock, Coins, Heart, LayoutGrid, List, Minus, Pencil, Plus, Printer, Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { formatAmount, formatDuration, formatPeople } from "@/lib/format";
import { restMinutes } from "@/lib/menu";
import { COSTS, DIFFICULTIES } from "@/lib/types";
import { scaleQuantity } from "@/lib/units";
import { useAuth } from "@/services/auth";
import { useFamily } from "@/services/family";
import { metaOf, useLibrary } from "@/services/library";
import { Button, ButtonLink } from "@/ui/Button";
import { Stars } from "@/ui/Stars";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";
import { deliverPdf, prefersFileShare } from "@/lib/deliver-pdf";
import { useAddToMenu } from "./useAddToMenu";
import { buildRecipePdf } from "./recipe-pdf";

function ingredientCaption(name: string): string {
  const trimmed = name.trim();
  if (/^(de\s|d['’])/i.test(trimmed)) return trimmed;
  return /^[aeiouhéèêëàâîïôûyhœ]/i.test(trimmed) ? `d'${trimmed}` : `de ${trimmed}`;
}

export function RecipeDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const modal = useModal();
  const { user } = useAuth();
  const family = useFamily();
  const library = useLibrary();
  const addToMenu = useAddToMenu();
  const recipe = library.recipeById(id);
  const meta = metaOf(library.meta, id);
  const [people, setPeople] = useState<number | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [grid, setGrid] = useState(true);
  const [checked, setChecked] = useState<string[]>([]);
  useTitle(recipe?.title ?? "Recette");

  if (library.loading) return <main className="px-6 py-16 text-ink-soft">Chargement…</main>;
  if (!recipe) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl">Recette introuvable</h1>
        <ButtonLink to="/livre" variant="secondary" className="mt-4">
          Retour au livre
        </ButtonLink>
      </main>
    );
  }

  const shownPeople = people ?? recipe.servings;
  const factor = shownPeople / (recipe.servings || 1);
  const isOwner = recipe.ownerId === user?.uid;
  const canEdit = isOwner || recipe.shared;
  const canDelete = isOwner || (recipe.shared && family.family?.ownerId === user?.uid);
  const noteValue = notes ?? meta.notes;
  const rest = restMinutes(recipe);
  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) + rest;
  const difficulty = DIFFICULTIES.find((item) => item.id === recipe.difficulty)?.label ?? "Facile";
  const cost = COSTS.find((item) => item.id === recipe.cost)?.label ?? "Bon marché";
  const back = recipe.categoryId ? `/livre/${recipe.categoryId}` : "/livre";

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      await modal.error(error);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-6">
      <button type="button" className="w-fit text-sm text-ink-soft" onClick={() => navigate(back)}>
        Retour au livre
      </button>
      {recipe.photoUrl && <img src={recipe.photoUrl} alt="" className="mx-auto aspect-[16/10] w-full max-h-80 rounded-2xl object-cover" />}
      <header className="flex flex-col items-center gap-5 text-center">
        <h1 className="font-display text-4xl font-semibold">{recipe.title}</h1>
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden className="size-4" />
            {formatDuration(total || recipe.prepMinutes || recipe.cookMinutes || 0)}
          </span>
          <span aria-hidden>•</span>
          <span className="inline-flex items-center gap-1">
            <ChefHat aria-hidden className="size-4" />
            {difficulty}
          </span>
          <span aria-hidden>•</span>
          <span className="inline-flex items-center gap-1">
            <Coins aria-hidden className="size-4" />
            {cost}
          </span>
        </p>
        <div className="flex gap-6">
          <button type="button" className="flex flex-col items-center gap-1" aria-pressed={meta.favorite} onClick={() => void run(() => library.setMeta(recipe.id, { favorite: !meta.favorite }))}>
            <span className="flex size-12 items-center justify-center rounded-full border border-line">
              <Heart aria-hidden className="size-5" fill={meta.favorite ? "currentColor" : "none"} />
            </span>
            Favori
          </button>
          <button
            type="button"
            className="flex flex-col items-center gap-1"
            aria-pressed={recipe.shared}
            onClick={() =>
              void run(async () => {
                if (!isOwner || !family.family) {
                  await modal.info({ title: "Partager", body: family.family ? "Seul l'auteur peut partager cette recette avec la famille." : "Créez une famille pour partager cette recette." });
                  return;
                }
                const next = !recipe.shared;
                const confirmed = await modal.confirm({
                  title: next ? "Partager avec la famille ?" : "Retirer le partage ?",
                  body: next ? "Tous les membres pourront voir et modifier cette recette." : "Elle redeviendra visible seulement par vous.",
                  confirmLabel: next ? "Partager" : "Retirer",
                });
                if (!confirmed) return;
                const saved = await library.save({
                  id: recipe.id,
                  title: recipe.title,
                  categoryId: recipe.categoryId,
                  categoryName: recipe.categoryName,
                  servings: recipe.servings,
                  ingredients: recipe.ingredients,
                  steps: recipe.steps,
                  prepMinutes: recipe.prepMinutes,
                  cookMinutes: recipe.cookMinutes,
                  restMinutes: rest || null,
                  difficulty: recipe.difficulty,
                  cost: recipe.cost,
                  tags: recipe.tags,
                  meals: recipe.meals,
                  shared: next,
                  photoFile: null,
                  removePhoto: false,
                  notes: meta.notes,
                });
                if (saved.photoNotice) await modal.info({ title: "Photo non envoyée", body: saved.photoNotice });
              })
            }
          >
            <span className="flex size-12 items-center justify-center rounded-full border border-line">
              <Share2 aria-hidden className="size-5" />
            </span>
            Partager
          </button>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-3xl">Ingrédients</h2>
        <hr className="border-[var(--line)]" />
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-full border border-line">
            <button type="button" className="flex size-11 items-center justify-center" aria-label="Diminuer le nombre de personnes" onClick={() => setPeople(Math.max(1, shownPeople - 1))}>
              <Minus aria-hidden className="size-4" />
            </button>
            <span className="min-w-28 text-center text-sm">{formatPeople(shownPeople)}</span>
            <button type="button" className="flex size-11 items-center justify-center" aria-label="Augmenter le nombre de personnes" onClick={() => setPeople(Math.min(48, shownPeople + 1))}>
              <Plus aria-hidden className="size-4" />
            </button>
          </div>
          <div className="inline-flex rounded-full border border-line">
            <button type="button" className={`flex size-11 items-center justify-center ${grid ? "text-gold" : ""}`} aria-label="Grille" aria-pressed={grid} onClick={() => setGrid(true)}>
              <LayoutGrid aria-hidden className="size-4" />
            </button>
            <button type="button" className={`flex size-11 items-center justify-center ${grid ? "" : "text-gold"}`} aria-label="Liste" aria-pressed={!grid} onClick={() => setGrid(false)}>
              <List aria-hidden className="size-4" />
            </button>
          </div>
        </div>
        <ul className={grid ? "grid grid-cols-2 items-start gap-3" : "flex flex-col gap-3"}>
          {recipe.ingredients.map((item) => {
            const amount = formatAmount(scaleQuantity(item.quantity, factor), item.unit);
            const on = checked.includes(item.id);
            return (
              <li key={item.id}>
                <label className={`flex gap-3 rounded-2xl border border-line p-3 ${on ? "text-ink-soft" : ""}`}>
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-[var(--gold)]"
                    checked={on}
                    onChange={() => setChecked((current) => (current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]))}
                  />
                  <span>
                    {amount && <span className="block font-semibold">{amount}</span>}
                    <span className="block text-sm">{amount ? ingredientCaption(item.name) : item.name}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-5">
        <h2 className="font-display text-3xl">Préparation</h2>
        <hr className="border-[var(--line)]" />
        <div className="rounded-3xl bg-surface-light px-4 py-6 text-center">
          <p>Temps total : {formatDuration(total)}</p>
          <hr className="my-4 border-[var(--line)]" />
          <div className="grid grid-cols-3 gap-2 text-sm">
            <p>Préparation : {recipe.prepMinutes ? formatDuration(recipe.prepMinutes) : "—"}</p>
            <p>Repos : {rest ? formatDuration(rest) : "—"}</p>
            <p>Cuisson : {recipe.cookMinutes ? formatDuration(recipe.cookMinutes) : "—"}</p>
          </div>
        </div>
        <ol className="flex flex-col gap-8">
          {recipe.steps.map((step, index) => (
            <li key={step.id}>
              <h3 className="text-xs tracking-[0.16em] text-ink-soft">ÉTAPE {index + 1}</h3>
              <p className="mt-2 leading-relaxed">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Mes notes</h2>
        <Stars value={meta.rating} onChange={(rating) => void run(() => library.setMeta(recipe.id, { rating }))} />
        <textarea className={`${input} min-h-28 py-3`} value={noteValue} onChange={(event) => setNotes(event.target.value)} />
        <Button type="button" variant="secondary" className="self-start" onClick={() => void run(() => library.setMeta(recipe.id, { notes: noteValue.trim() }))}>
          Enregistrer la note
        </Button>
        <Button type="button" variant="ghost" className="self-start" onClick={() => void addToMenu(recipe)}>
          Ajouter au menu
        </Button>
      </section>

      <div className="no-print flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            void run(async () => {
              const doc = await buildRecipePdf(recipe, noteValue);
              const filename = `${recipe.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "recette"}.pdf`;
              if (prefersFileShare()) await deliverPdf(doc, filename);
              else doc.save(filename);
            })
          }
        >
          <Printer aria-hidden className="size-4" />
          Imprimer
        </Button>
        {canEdit && (
          <ButtonLink to={`/recettes/${recipe.id}/modifier`} variant="secondary">
            <Pencil aria-hidden className="size-4" />
            Modifier
          </ButtonLink>
        )}
        {canDelete && (
          <Button
            type="button"
            variant="danger"
            onClick={() =>
              void run(async () => {
                const confirmed = await modal.destructive({ title: "Supprimer cette recette ?", body: "La photo et le texte seront effacés. Cette action est définitive." });
                if (!confirmed) return;
                await library.remove(recipe);
                navigate(back);
              })
            }
          >
            <Trash2 aria-hidden className="size-4" />
            Supprimer
          </Button>
        )}
      </div>
    </main>
  );
}
