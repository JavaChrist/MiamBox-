import { Clock, Heart, Hourglass, Pencil, Share2, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { formatAmount, formatDuration, formatPeople } from "@/lib/format";
import { DIET_TAGS } from "@/lib/types";
import { fold, scaleQuantity } from "@/lib/units";
import { useAuth } from "@/services/auth";
import { useFamily } from "@/services/family";
import { metaOf, useLibrary } from "@/services/library";
import { Button, ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { Stars } from "@/ui/Stars";
import { Stepper } from "@/ui/Stepper";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";
import { useAddToMenu } from "./useAddToMenu";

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
  useTitle(recipe?.title ?? "Recette");

  if (library.loading) {
    return (
      <Page title="Recette" back={{ to: "/recettes", label: "Recettes" }}>
        <p className="text-ink-soft">Chargement…</p>
      </Page>
    );
  }
  if (!recipe) {
    return (
      <Page title="Recette introuvable" back={{ to: "/recettes", label: "Recettes" }}>
        <p className="text-ink-soft">Elle a peut-être été supprimée, ou vous n'y avez pas accès.</p>
      </Page>
    );
  }

  const shownPeople = people ?? recipe.servings;
  const factor = shownPeople / (recipe.servings || 1);
  const isOwner = recipe.ownerId === user?.uid;
  const canEdit = isOwner || recipe.shared;
  const canDelete = isOwner || (recipe.shared && family.family?.ownerId === user?.uid);
  const noteValue = notes ?? meta.notes;
  const rest = recipe.steps.reduce((sum, step) => sum + (step.restMinutes ?? 0), 0);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      await modal.error(error);
    }
  };

  return (
    <Page title={recipe.title} back={{ to: "/recettes", label: "Recettes" }}>
      <div className="overflow-hidden rounded-3xl border border-line bg-surface">
        {recipe.photoUrl ? <img src={recipe.photoUrl} alt="" className="aspect-[16/9] w-full object-cover" /> : null}
        <div className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            {recipe.categoryName && <span className="rounded-full bg-gold-soft px-3 py-1 text-ink">{recipe.categoryName}</span>}
            {recipe.shared && <span className="rounded-full bg-gold-soft px-3 py-1 text-ink">Partagée</span>}
            {recipe.prepMinutes ? (
              <span className="inline-flex items-center gap-1">
                <Clock aria-hidden className="size-4" />
                Préparation {formatDuration(recipe.prepMinutes)}
              </span>
            ) : null}
            {recipe.cookMinutes ? <span>Cuisson {formatDuration(recipe.cookMinutes)}</span> : null}
            {rest > 0 ? (
              <span className="inline-flex items-center gap-1">
                <Hourglass aria-hidden className="size-4" />
                Repos {formatDuration(rest)}
              </span>
            ) : null}
          </div>
          {recipe.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {recipe.tags.map((tag) => (
                <li key={tag} className={`rounded-full px-3 py-1 text-sm ${DIET_TAGS.some((item) => fold(item) === fold(tag)) ? "bg-gold-soft text-ink" : "bg-surface-light text-ink"}`}>
                  {tag}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-abyss p-3">
            <div>
              <p className="text-sm text-ink-soft">Afficher pour</p>
              <p className="text-sm text-ink-soft">Recette écrite pour {formatPeople(recipe.servings)}</p>
            </div>
            <Stepper value={shownPeople} min={1} max={48} label="le nombre de personnes" onChange={setPeople} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void addToMenu(recipe).catch((error: unknown) => modal.error(error))}>
              <Users aria-hidden className="size-5" />
              Ajouter au menu
            </Button>
            <Button type="button" variant="ghost" onClick={() => void run(() => library.setMeta(recipe.id, { favorite: !meta.favorite }))}>
              <Heart aria-hidden className="size-5" fill={meta.favorite ? "currentColor" : "none"} />
              {meta.favorite ? "Dans les favoris" : "Favori"}
            </Button>
          </div>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Ingrédients</h2>
        <ul className="flex flex-col gap-2">
          {recipe.ingredients.map((item) => {
            const amount = formatAmount(scaleQuantity(item.quantity, factor), item.unit);
            return (
              <li key={item.id} className="flex gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <span className="min-w-24 font-semibold tabular-nums">{amount}</span>
                <span>{item.name}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Préparation</h2>
        <ol className="flex flex-col gap-3">
          {recipe.steps.map((step, index) => (
            <li key={step.id} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className="font-display text-xl text-gold">{index + 1}</span>
              <div className="flex flex-col gap-2">
                <p>{step.text}</p>
                {step.restMinutes ? (
                  <p className="inline-flex items-center gap-2 text-sm text-ink-soft">
                    <Hourglass aria-hidden className="size-4" />
                    Repos : {formatDuration(step.restMinutes)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
        <h2 className="font-display text-2xl">Mes notes</h2>
        <p className="text-sm text-ink-soft">Visibles seulement par vous, même si la recette est partagée.</p>
        <Stars value={meta.rating} onChange={(rating) => void run(() => library.setMeta(recipe.id, { rating }))} />
        <textarea className={`${input} min-h-28 py-3`} value={noteValue} onChange={(event) => setNotes(event.target.value)} />
        <Button type="button" variant="secondary" className="self-start" onClick={() => void run(() => library.setMeta(recipe.id, { notes: noteValue.trim() }))}>
          Enregistrer la note
        </Button>
      </section>

      <div className="no-print flex flex-wrap gap-2">
        {canEdit && (
          <ButtonLink to={`/recettes/${recipe.id}/modifier`} variant="secondary">
            <Pencil aria-hidden className="size-5" />
            Modifier
          </ButtonLink>
        )}
        {isOwner && family.family && (
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              void run(async () => {
                const next = !recipe.shared;
                const confirmed = await modal.confirm({
                  title: next ? "Partager avec la famille ?" : "Retirer le partage ?",
                  body: next
                    ? "Tous les membres pourront voir et modifier cette recette."
                    : "Elle redeviendra visible seulement par vous.",
                  confirmLabel: next ? "Partager" : "Retirer",
                });
                if (!confirmed) return;
                await library.save({
                  id: recipe.id,
                  title: recipe.title,
                  categoryId: recipe.categoryId,
                  categoryName: recipe.categoryName,
                  servings: recipe.servings,
                  ingredients: recipe.ingredients,
                  steps: recipe.steps,
                  prepMinutes: recipe.prepMinutes,
                  cookMinutes: recipe.cookMinutes,
                  tags: recipe.tags,
                  shared: next,
                  photoFile: null,
                  removePhoto: false,
                  notes: meta.notes,
                });
              })
            }
          >
            <Share2 aria-hidden className="size-5" />
            {recipe.shared ? "Retirer le partage" : "Partager"}
          </Button>
        )}
        {canDelete && (
          <Button
            type="button"
            variant="danger"
            onClick={() =>
              void run(async () => {
                const confirmed = await modal.destructive({
                  title: "Supprimer cette recette ?",
                  body: "La photo et le texte seront effacés. Cette action est définitive.",
                });
                if (!confirmed) return;
                await library.remove(recipe);
                navigate("/recettes");
              })
            }
          >
            <Trash2 aria-hidden className="size-5" />
            Supprimer
          </Button>
        )}
        {!isOwner && recipe.shared && <p className="self-center text-sm text-ink-soft">Recette de la famille. Vous pouvez la modifier.</p>}
      </div>
      <Link to="/recettes" className="sr-only">
        Retour
      </Link>
    </Page>
  );
}
