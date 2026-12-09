import { ShoppingCart, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { formatDuration, formatPeople } from "@/lib/format";
import { menuTotals, plannedFromMenu, scaledLines, serviceLine, suggestedSteps } from "@/lib/menu";
import { MENU_ROLES, type MenuRole } from "@/lib/types";
import { useLibrary } from "@/services/library";
import { usePlans } from "@/services/plans";
import { Button, ButtonLink } from "@/ui/Button";
import { RecipeThumb } from "@/ui/RecipeThumb";
import { Page } from "@/ui/Page";
import { Stepper } from "@/ui/Stepper";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function MenuScreen() {
  useTitle("Menu");
  const navigate = useNavigate();
  const modal = useModal();
  const { recipes } = useLibrary();
  const plans = usePlans();
  const entries = plannedFromMenu(plans.menu, recipes);
  const totals = menuTotals(entries);
  const steps = suggestedSteps(entries);
  const service = serviceLine(entries);

  return (
    <Page title="Menu" lede="Choisissez les recettes sur leurs fiches, puis réglez le nombre de convives." actions={<ButtonLink to="/recettes" variant="secondary">Choisir des recettes</ButtonLink>}>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-5">
        <div>
          <h2 className="font-display text-2xl">Convives</h2>
          <p className="text-sm text-ink-soft">Les quantités du menu suivent ce nombre, sauf réglage par recette.</p>
        </div>
        <Stepper value={plans.menu.people} min={1} max={48} label="le nombre de convives" onChange={(people) => void plans.setMenuPeople(people).catch((error: unknown) => modal.error(error))} />
      </section>

      {entries.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-line p-6">
          <h2 className="font-display text-2xl">Le menu est vide</h2>
          <p className="mt-2 text-ink-soft">Sur une recette, le bouton Menu permet de la placer en entrée, en plat ou en dessert.</p>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.recipe.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <RecipeThumb photo={entry.recipe.photoUrl} title={entry.recipe.title} />
                  <div>
                  <h3 className="font-display text-xl">{entry.recipe.title}</h3>
                  <p className="text-sm text-ink-soft">Écrite pour {formatPeople(entry.recipe.servings)}</p>
                  </div>
                </div>
                <button type="button" className="inline-flex size-11 items-center justify-center rounded-xl text-ink-soft hover:text-danger" aria-label={`Retirer ${entry.recipe.title}`} onClick={() => void plans.removeFromMenu(entry.recipe.id)}>
                  <Trash2 aria-hidden className="size-5" />
                </button>
              </div>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Rôle
                <select
                  className="field-select min-h-12 rounded-xl border border-line bg-abyss px-3 pr-12 font-normal"
                  value={entry.role}
                  onChange={(event) => void plans.setMenuRole(entry.recipe.id, event.target.value as MenuRole)}
                >
                  {MENU_ROLES.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-ink-soft">Pour cette recette : {formatPeople(entry.people)}</span>
                <div className="flex items-center gap-2">
                  <Stepper value={entry.people} min={1} max={48} label={`les convives pour ${entry.recipe.title}`} onChange={(people) => void plans.setMenuItemPeople(entry.recipe.id, people)} />
                  <Button type="button" variant="ghost" onClick={() => void plans.setMenuItemPeople(entry.recipe.id, null)}>
                    Comme le menu
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {entries.length > 0 && (
        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">Temps du menu</h2>
          <ul className="grid gap-2 sm:grid-cols-3">
            <li className="rounded-2xl bg-abyss p-3">Préparation active<br /><strong>{formatDuration(totals.prep)}</strong></li>
            <li className="rounded-2xl bg-abyss p-3">Cuisson<br /><strong>{formatDuration(totals.cook)}</strong></li>
            <li className="rounded-2xl bg-abyss p-3">Repos<br /><strong>{formatDuration(totals.rest)}</strong></li>
          </ul>
          <h3 className="font-semibold">Ordre suggéré</h3>
          <p className="text-sm text-ink-soft">On commence par ce qui demande le plus de cuisson ou de repos. Les temps ne se lancent pas tout seuls.</p>
          <ol className="flex flex-col gap-2">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {service && <p className="text-ink-soft">{service}</p>}
          <Button
            type="button"
            onClick={() =>
              void plans
                .rebuildShopping(scaledLines(entries), `Menu · ${formatPeople(plans.menu.people)}`, "menu")
                .then(() => navigate("/courses"))
                .catch((error: unknown) => modal.error(error))
            }
          >
            <ShoppingCart aria-hidden className="size-5" />
            Créer la liste de courses
          </Button>
        </section>
      )}
    </Page>
  );
}
