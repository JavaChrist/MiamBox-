import { ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { formatDay, formatShortDay, weekDays } from "@/lib/dates";
import { formatPeople } from "@/lib/format";
import { plannedFromWeek, scaledLines } from "@/lib/menu";
import { recipeMatchesMeal } from "@/lib/meals";
import { MEALS, type MealId, type Recipe } from "@/lib/types";
import { fold } from "@/lib/units";
import { useLibrary } from "@/services/library";
import { usePlans } from "@/services/plans";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { Stepper } from "@/ui/Stepper";
import { RecipeThumb } from "@/ui/RecipeThumb";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function PlannerScreen() {
  useTitle("Semaine");
  const navigate = useNavigate();
  const modal = useModal();
  const { recipes, categories } = useLibrary();
  const plans = usePlans();
  const [picker, setPicker] = useState<{ date: string; meal: MealId } | null>(null);
  const days = weekDays(plans.weekStart);

  const assign = (date: string, meal: MealId, recipeId: string | null) => {
    void plans.assignSlot(date, meal, recipeId).catch((error: unknown) => modal.error(error));
  };

  return (
    <Page
      title="Semaine"
      lede={`Du ${formatDay(plans.weekStart)} au ${formatDay(days[6] ?? plans.weekStart)}.`}
      actions={
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={() => plans.shiftWeek(-1)}>
            Semaine précédente
          </Button>
          <Button type="button" variant="secondary" onClick={() => plans.shiftWeek(1)}>
            Semaine suivante
          </Button>
        </div>
      }
    >
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-5">
        <div>
          <h2 className="font-display text-2xl">Personnes</h2>
          <p className="text-sm text-ink-soft">La liste de courses de la semaine utilise ce nombre.</p>
        </div>
        <Stepper value={plans.week.people} label="le nombre de personnes" onChange={(people) => void plans.setWeekPeople(people)} />
      </section>
      <div className="flex flex-col gap-3">
        {days.map((date) => (
          <section key={date} className="rounded-3xl border border-line bg-surface p-4">
            <h2 className="font-display text-xl">{formatShortDay(date)}</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {MEALS.map((meal) => {
                const recipeId = plans.week.slots[date]?.[meal.id];
                const recipe = recipes.find((item) => item.id === recipeId);
                return (
                  <li key={meal.id} className="flex items-center justify-between gap-3 rounded-2xl bg-abyss px-3 py-2">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{meal.label}</p>
                      <p>{recipe ? recipe.title : recipeId ? "Recette introuvable" : "Rien de prévu"}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="secondary" className="min-h-10 px-3" onClick={() => setPicker({ date, meal: meal.id })}>
                        Choisir
                      </Button>
                      {recipeId && (
                        <Button type="button" variant="ghost" className="min-h-10 px-3" onClick={() => assign(date, meal.id, null)}>
                          Retirer
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <Button
        type="button"
        onClick={() => {
          const entries = plannedFromWeek(plans.week, recipes);
          if (!entries.length) {
            void modal.info({ title: "Semaine vide", body: "Assignez au moins une recette avant de créer la liste." });
            return;
          }
          void plans
            .rebuildShopping(scaledLines(entries), `Semaine du ${formatDay(plans.weekStart)} · ${formatPeople(plans.week.people)}`, "week")
            .then(() => navigate("/courses"))
            .catch((error: unknown) => modal.error(error));
        }}
      >
        <ShoppingCart aria-hidden className="size-5" />
        Liste de courses de la semaine
      </Button>
      {picker && (
        <RecipePicker
          recipes={recipes}
          categories={categories}
          meal={picker.meal}
          title={`${formatShortDay(picker.date)} · ${MEALS.find((meal) => meal.id === picker.meal)?.label ?? ""}`}
          onClose={() => setPicker(null)}
          onPick={(recipeId) => {
            assign(picker.date, picker.meal, recipeId);
            setPicker(null);
          }}
        />
      )}
    </Page>
  );
}

function RecipePicker({
  title,
  recipes,
  categories,
  meal,
  onClose,
  onPick,
}: {
  title: string;
  recipes: Recipe[];
  categories: ReturnType<typeof useLibrary>["categories"];
  meal: MealId;
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const visible = recipes
    .filter((recipe) => recipeMatchesMeal(recipe, categories, meal, showAll) && fold(recipe.title).includes(fold(query)))
    .slice(0, 40);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--overlay)] p-4 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[80dvh] w-full max-w-md flex-col gap-3 rounded-2xl border border-line bg-surface p-5 text-ink" onClick={(event) => event.stopPropagation()}>
        <h2 className="font-display text-2xl">{title}</h2>
        <input className={input} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher une recette" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-[var(--gold)]" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
          Afficher toutes les recettes
        </label>
        <ul className="flex max-h-80 flex-col gap-2 overflow-auto">
          {visible.map((recipe) => (
            <li key={recipe.id}>
              <button type="button" className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line px-3 text-left hover:bg-gold-soft" onClick={() => onPick(recipe.id)}>
                <RecipeThumb photo={recipe.photoUrl} title={recipe.title} />
                {recipe.title}
              </button>
            </li>
          ))}
          {visible.length === 0 && <li className="text-ink-soft">{showAll ? "Aucune recette." : "Aucune recette pour ce repas. Cochez « Afficher toutes les recettes » pour tout voir."}</li>}
        </ul>
        <Button type="button" variant="secondary" onClick={onClose}>
          Fermer
        </Button>
      </div>
    </div>
  );
}
