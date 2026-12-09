import { Heart, Plus, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { formatDuration } from "@/lib/format";
import { childrenOf, descendantIds, isKnownSection, rootsOf } from "@/lib/sections";
import { ALLERGEN_TAGS, DIET_TAGS } from "@/lib/types";
import { fold } from "@/lib/units";
import { metaOf, useLibrary } from "@/services/library";
import { RecipeThumb } from "@/ui/RecipeThumb";
import { useTitle } from "@/ui/useTitle";

export function Book() {
  const { sectionId } = useParams();
  const navigate = useNavigate();
  const library = useLibrary();
  const roots = rootsOf(library.categories);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "mine" | "family">("all");
  const [favorites, setFavorites] = useState(false);
  const [tag, setTag] = useState("");
  const [wholeBook, setWholeBook] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const loose = sectionId === "sans-section";
  const root = loose
    ? undefined
    : roots.find((item) => item.id === sectionId) ??
      roots.find((item) => sectionId && childrenOf(library.categories, item.id).some((child) => child.id === sectionId || descendantIds(library.categories, item.id).includes(sectionId))) ??
      roots[0];
  const node = loose ? undefined : library.categories.find((item) => item.id === sectionId) ?? root;
  const subs = root ? childrenOf(library.categories, root.id) : [];

  useEffect(() => {
    if (library.loading || loose || !root || !node) return;
    if (sectionId !== node.id) navigate(`/livre/${node.id}`, { replace: true });
  }, [library.loading, loose, navigate, node, root, sectionId]);

  useTitle(node?.name ?? "Le livre");

  const scopeIds = useMemo(() => {
    if (!node || wholeBook) return null;
    return new Set([node.id, ...descendantIds(library.categories, node.id)]);
  }, [library.categories, node, wholeBook]);

  const recipes = useMemo(() => {
    const needle = fold(query);
    return library.recipes
      .filter((recipe) => {
        if (loose) {
          if (isKnownSection(library.categories, recipe.categoryId)) return false;
        } else if (scopeIds && !(recipe.categoryId && scopeIds.has(recipe.categoryId))) return false;
        if (scope === "mine" && recipe.shared) return false;
        if (scope === "family" && !recipe.shared) return false;
        if (favorites && !metaOf(library.meta, recipe.id).favorite) return false;
        if (tag && !recipe.tags.some((item) => fold(item) === fold(tag))) return false;
        if (!needle) return true;
        return fold([recipe.title, ...recipe.ingredients.map((item) => item.name)].join(" ")).includes(needle);
      })
      .sort((a, b) => a.title.localeCompare(b.title, "fr"));
  }, [favorites, library.categories, library.meta, library.recipes, loose, query, scope, scopeIds, tag]);

  const filtersOn = Boolean(query || tag || favorites || scope !== "all" || wholeBook);
  const hasLoose = library.recipes.some((recipe) => !isKnownSection(library.categories, recipe.categoryId));

  if (library.loading) {
    return <main className="px-6 py-16 text-ink-soft">Ouverture du livre…</main>;
  }

  return (
    <main className="book-shell">
      <div className="book-tabs book-tabs-top" role="tablist" aria-label="Sections">
        <Tab label="Couverture" active={false} onClick={() => navigate("/")} />
        {roots.map((item) => (
          <Tab key={item.id} active={item.id === root?.id} label={item.name} onClick={() => navigate(`/livre/${item.id}`)} />
        ))}
        {hasLoose && <Tab active={loose} label="Autres" onClick={() => navigate("/livre/sans-section")} />}
      </div>
      <div className="book-spread">
        <article key={node?.id ?? "vide"} className="book-page page-turn">
          <header className="mb-6 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs tracking-[0.18em] text-ink-soft uppercase">{root && node && root.id !== node.id ? root.name : "MiamBox"}</p>
              <h1 className="font-display text-4xl font-semibold">{loose ? "Autres" : root?.name ?? node?.name ?? "Le livre"}</h1>
            </div>
            <button type="button" className="relative inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-3 text-sm" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal aria-hidden className="size-4" />
              Filtres
              {filtersOn && <span className="absolute top-1 right-1 size-2 rounded-full bg-gold-solid" aria-hidden />}
            </button>
          </header>
          {subs.length > 0 && root && (
            <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Sous-sections">
              <SubTab active={node?.id === root.id} label="Tout" onClick={() => navigate(`/livre/${root.id}`)} />
              {subs.map((item) => (
                <SubTab key={item.id} active={node?.id === item.id} label={item.name} onClick={() => navigate(`/livre/${item.id}`)} />
              ))}
            </div>
          )}
          {recipes.length === 0 ? (
            <p className="text-ink-soft">Aucune recette dans cette section.</p>
          ) : (
            <ol className="divide-y divide-[var(--line)]">
              {recipes.map((recipe) => {
                const minutes = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) + (recipe.restMinutes ?? 0);
                const favorite = metaOf(library.meta, recipe.id).favorite;
                return (
                  <li key={recipe.id}>
                    <Link to={`/recettes/${recipe.id}`} className="flex items-center justify-between gap-4 py-3 focus-visible:outline-2 focus-visible:outline-gold">
                      <span className="flex min-w-0 items-center gap-3">
                        <RecipeThumb photo={recipe.photoUrl} title={recipe.title} />
                        <span className="font-display text-xl">
                          {favorite && <Heart aria-hidden className="mr-2 inline size-4 text-gold" fill="currentColor" />}
                          {recipe.title}
                        </span>
                      </span>
                      {minutes > 0 && <span className="shrink-0 text-sm text-ink-soft">{formatDuration(minutes)}</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
          <Link to="/recettes/nouvelle" state={{ fresh: true }} className="mt-8 inline-flex items-center gap-2 text-sm text-gold">
            <Plus aria-hidden className="size-4" />
            Nouvelle recette
          </Link>
        </article>
        <div className="book-tabs book-tabs-side" role="tablist" aria-label="Sections">
          <Tab label="Couverture" active={false} onClick={() => navigate("/")} side />
          {roots.map((item) => (
            <Tab key={item.id} active={item.id === root?.id} label={item.name} onClick={() => navigate(`/livre/${item.id}`)} side />
          ))}
          {hasLoose && <Tab active={loose} label="Autres" onClick={() => navigate("/livre/sans-section")} side />}
        </div>
      </div>
      {filtersOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-[var(--overlay)]" onClick={() => setFiltersOpen(false)}>
          <form className="max-h-[85dvh] w-full overflow-auto rounded-t-3xl bg-surface p-5" onClick={(event) => event.stopPropagation()} onSubmit={(event) => event.preventDefault()}>
            <h2 className="font-display text-2xl">Filtres</h2>
            <label className="mt-4 flex flex-col gap-1 text-sm font-semibold">
              Recherche
              <input className="min-h-12 rounded-xl border border-line bg-abyss px-4 font-normal" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titre ou ingrédient" />
            </label>
            <fieldset className="mt-4 flex flex-col gap-2">
              <legend className="text-sm font-semibold">Livre</legend>
              {(
                [
                  ["all", "Toutes"],
                  ["mine", "Les miennes"],
                  ["family", "Famille"],
                ] as const
              ).map(([id, label]) => (
                <label key={id} className="flex items-center gap-2">
                  <input type="radio" name="scope" checked={scope === id} onChange={() => setScope(id)} />
                  {label}
                </label>
              ))}
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={favorites} onChange={(event) => setFavorites(event.target.checked)} />
                Favoris
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={wholeBook} onChange={(event) => setWholeBook(event.target.checked)} />
                Tout le livre
              </label>
            </fieldset>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">Régime et allergènes</legend>
              <div className="mt-2 flex flex-col gap-2">
                {[...DIET_TAGS, ...ALLERGEN_TAGS].map((item) => (
                  <label key={item} className="flex items-center gap-2">
                    <input type="checkbox" checked={tag === item} onChange={() => setTag(tag === item ? "" : item)} />
                    {item}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="button" className="mt-5 min-h-12 w-full rounded-xl bg-gold-solid font-semibold text-on-gold" onClick={() => setFiltersOpen(false)}>
              Voir les recettes
            </button>
          </form>
        </div>
      )}
    </main>
  );
}

function Tab({ label, active, onClick, side = false }: { label: string; active: boolean; onClick: () => void; side?: boolean }) {
  return (
    <button type="button" role="tab" aria-selected={active} className={`book-tab ${side ? "book-tab-side" : ""} ${active ? "book-tab-active" : ""}`} onClick={onClick}>
      {label}
    </button>
  );
}

function SubTab({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" role="tab" aria-selected={active} className={`book-subtab ${active ? "book-subtab-active" : ""}`} onClick={onClick}>
      {label}
    </button>
  );
}
