import { Refrigerator, Search, SlidersHorizontal, Tags } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ALLERGEN_TAGS, DIET_TAGS } from "@/lib/types";
import { fold } from "@/lib/units";
import { metaOf, useLibrary } from "@/services/library";
import { ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { chip, chipActive, input } from "@/ui/styles";
import { useTitle } from "@/ui/useTitle";
import { RecipeCard } from "./RecipeCard";

export function RecipeList() {
  useTitle("Recettes");
  const { recipes, categories, meta, loading } = useLibrary();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const [favorites, setFavorites] = useState(false);
  const [scope, setScope] = useState<"all" | "mine" | "family">("all");

  const categoryNames = useMemo(() => {
    const names: string[] = [];
    const seen = new Set<string>();
    for (const item of categories) {
      names.push(item.name);
      seen.add(fold(item.name));
    }
    for (const recipe of recipes) {
      const name = recipe.categoryName || "Sans catégorie";
      if (!seen.has(fold(name))) {
        names.push(name);
        seen.add(fold(name));
      }
    }
    return names;
  }, [categories, recipes]);

  const filtered = useMemo(() => {
    const needle = fold(query);
    return recipes
      .filter((recipe) => {
        if (scope === "mine" && recipe.shared) return false;
        if (scope === "family" && !recipe.shared) return false;
        if (favorites && !metaOf(meta, recipe.id).favorite) return false;
        if (category && fold(recipe.categoryName || "Sans catégorie") !== fold(category)) return false;
        if (tag && !recipe.tags.some((item) => fold(item) === fold(tag))) return false;
        if (!needle) return true;
        const haystack = fold([recipe.title, recipe.categoryName, ...recipe.ingredients.map((item) => item.name), ...recipe.tags].join(" "));
        return haystack.includes(needle);
      })
      .sort((a, b) => Number(metaOf(meta, b.id).favorite) - Number(metaOf(meta, a.id).favorite) || b.updatedAt - a.updatedAt);
  }, [category, favorites, meta, query, recipes, scope, tag]);

  return (
    <Page
      title="Recettes"
      lede="Votre livre, et les recettes partagées avec la famille."
      actions={
        <>
          <ButtonLink to="/recettes/nouvelle" state={{ fresh: true }}>Nouvelle recette</ButtonLink>
          <ButtonLink to="/importer" variant="secondary">
            Importer
          </ButtonLink>
          <ButtonLink to="/frigo" variant="secondary">
            <Refrigerator aria-hidden className="size-5" />
            Frigo
          </ButtonLink>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="relative">
          <span className="sr-only">Rechercher</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-soft" />
          <input className={`${input} pl-11`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titre, ingrédient, étiquette" />
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <FilterChip active={scope === "all"} onClick={() => setScope("all")}>
            Toutes
          </FilterChip>
          <FilterChip active={scope === "mine"} onClick={() => setScope("mine")}>
            Les miennes
          </FilterChip>
          <FilterChip active={scope === "family"} onClick={() => setScope("family")}>
            Famille
          </FilterChip>
          <FilterChip active={favorites} onClick={() => setFavorites((current) => !current)}>
            Favoris
          </FilterChip>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Catégories">
          <FilterChip active={!category} onClick={() => setCategory("")}>
            <SlidersHorizontal aria-hidden className="size-4" />
            Catégories
          </FilterChip>
          {categoryNames.map((name) => (
            <FilterChip key={name} active={category === name} onClick={() => setCategory(category === name ? "" : name)}>
              {name}
            </FilterChip>
          ))}
          <ButtonLink to="/categories" variant="ghost" className="min-h-10 px-3 text-sm">
            <Tags aria-hidden className="size-4" />
            Gérer
          </ButtonLink>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Étiquettes">
          {[...DIET_TAGS, ...ALLERGEN_TAGS].map((item) => (
            <FilterChip key={item} active={tag === item} onClick={() => setTag(tag === item ? "" : item)}>
              {item}
            </FilterChip>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-ink-soft">Chargement des recettes…</p>
      ) : filtered.length === 0 ? (
        <section className="flex flex-col items-start gap-3 rounded-3xl border border-dashed border-line p-6">
          <h2 className="font-display text-2xl">Rien à afficher</h2>
          <p className="text-ink-soft">{recipes.length === 0 ? "Ajoutez une recette, importez-en une, ou partez des exemples proposés à l'ouverture." : "Aucun résultat pour ces filtres."}</p>
          <ButtonLink to="/recettes/nouvelle" state={{ fresh: true }}>Écrire une recette</ButtonLink>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {filtered.map((recipe) => (
            <li key={recipe.id}>
              <RecipeCard recipe={recipe} />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={active ? chipActive : chip} aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}
