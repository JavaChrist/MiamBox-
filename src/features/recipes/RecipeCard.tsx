import { Clock, Heart, Plus, UtensilsCrossed } from "lucide-react";
import { Link } from "react-router";
import { formatDuration } from "@/lib/format";
import type { Recipe, RecipeMeta } from "@/lib/types";
import { metaOf, useLibrary } from "@/services/library";
import { useModal } from "@/ui/modal/ModalProvider";
import { useAddToMenu } from "./useAddToMenu";

export function RecipeCard({ recipe }: { recipe: Recipe }) {
  const library = useLibrary();
  const modal = useModal();
  const addToMenu = useAddToMenu();
  const meta: RecipeMeta = metaOf(library.meta, recipe.id);
  const minutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);

  const toggleFavorite = () => {
    void library.setMeta(recipe.id, { favorite: !meta.favorite }).catch((error: unknown) => modal.error(error));
  };

  return (
    <article className="fade-in flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow)]">
      <Link to={`/recettes/${recipe.id}`} className="flex flex-col gap-3 focus-visible:outline-2 focus-visible:outline-gold">
        <div className="relative aspect-[4/3] bg-surface-light">
          {recipe.photoUrl ? (
            <img src={recipe.photoUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-ink-soft">
              <UtensilsCrossed aria-hidden className="size-12" strokeWidth={1.4} />
            </div>
          )}
          {recipe.shared && <span className="absolute top-3 left-3 rounded-full bg-deep px-3 py-1 text-xs font-semibold text-gold">Famille</span>}
        </div>
        <div className="flex flex-col gap-2 px-4">
          <h2 className="font-display text-xl font-semibold">{recipe.title}</h2>
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            {recipe.categoryName && <span>{recipe.categoryName}</span>}
            {minutes > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock aria-hidden className="size-4" />
                {formatDuration(minutes)}
              </span>
            )}
          </p>
          {recipe.tags.length > 0 && (
            <ul className="flex flex-wrap gap-1 pb-1">
              {recipe.tags.slice(0, 3).map((tag) => (
                <li key={tag} className="rounded-full bg-gold-soft px-2 py-0.5 text-xs text-ink">
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Link>
      <div className="mt-auto flex items-center justify-between gap-2 px-3 py-3">
        <button type="button" className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-gold ${meta.favorite ? "text-gold" : "text-ink-soft"}`} aria-pressed={meta.favorite} onClick={toggleFavorite}>
          <Heart aria-hidden className="size-5" fill={meta.favorite ? "currentColor" : "none"} />
          Favori
        </button>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink hover:bg-gold-soft focus-visible:outline-2 focus-visible:outline-gold" onClick={() => void addToMenu(recipe).catch((error: unknown) => modal.error(error))}>
          <Plus aria-hidden className="size-5" />
          Menu
        </button>
      </div>
    </article>
  );
}
