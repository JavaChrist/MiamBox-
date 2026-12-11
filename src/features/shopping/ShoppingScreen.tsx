import { ChevronDown, ChevronRight, FileDown, House, LoaderCircle, Printer, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { mondayOf } from "@/lib/dates";
import { formatAmount, formatPeople } from "@/lib/format";
import { plannedFromMenu, plannedFromWeek, scaledLines } from "@/lib/menu";
import { visibleItems } from "@/lib/shopping";
import { reviewShopping } from "@/services/assistant";
import { useLibrary } from "@/services/library";
import { usePlans } from "@/services/plans";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";
import { deliverPdf, prefersFileShare } from "@/lib/deliver-pdf";
import { createShoppingPdf, downloadShoppingPdf } from "./pdf";

export function ShoppingScreen() {
  useTitle("Courses");
  const modal = useModal();
  const { recipes } = useLibrary();
  const plans = usePlans();
  const [name, setName] = useState("");
  const [homeOpen, setHomeOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const shown = visibleItems(plans.shopping.items).sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name, "fr"));
  const atHome = plans.shopping.items.filter((item) => item.atHome);

  const rebuild = (source: "menu" | "week") => {
    const entries = source === "menu" ? plannedFromMenu(plans.menu, recipes) : plannedFromWeek(plans.week, recipes);
    if (!entries.length) {
      void modal.info({
        title: source === "menu" ? "Menu vide" : "Semaine vide",
        body: source === "menu" ? "Ajoutez des recettes au menu avant de générer la liste." : "Assignez des recettes dans la semaine avant de générer la liste.",
      });
      return;
    }
    const label = source === "menu" ? `Menu · ${formatPeople(plans.menu.people)}` : `Semaine du ${formatDay(plans.week.weekStart)} · ${formatPeople(plans.week.people)}`;
    void plans.rebuildShopping(scaledLines(entries), label, source).catch((error: unknown) => modal.error(error));
  };

  return (
    <Page title="Courses" lede={shown.length ? plans.shopping.label || "Enregistrée dans votre compte." : "Générez-la depuis le menu ou la semaine, ou ajoutez un article."}>
      <div className="no-print flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => rebuild("menu")}>
          Depuis le menu
        </Button>
        <Button type="button" variant="secondary" onClick={() => rebuild("week")}>
          Depuis la semaine
        </Button>
        {shown.length > 1 && (
          <Button
            type="button"
            variant="secondary"
            disabled={reviewing}
            onClick={() => {
              setReviewing(true);
              const visible = shown;
              void reviewShopping(visible.map((item) => ({ name: item.name, quantity: item.quantity, unit: item.unit })))
                .then((groups) => plans.reviewShopping(visible, groups))
                .then(async (merged) => {
                  await modal.info({
                    title: merged > 0 ? "Liste vérifiée" : "Rien à regrouper",
                    body: merged > 0 ? `${merged} ligne${merged > 1 ? "s" : ""} en double ont été additionnées.` : "L'assistant n'a pas trouvé d'articles identiques écrits différemment.",
                  });
                })
                .catch((error: unknown) => modal.error(error))
                .finally(() => setReviewing(false));
            }}
          >
            {reviewing ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Sparkles aria-hidden className="size-5" />}
            Vérifier
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={() => downloadShoppingPdf(plans.shopping.label || "Liste de courses", plans.shopping.items)}>
          <FileDown aria-hidden className="size-5" />
          PDF
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            if (!prefersFileShare()) {
              window.print();
              return;
            }
            void deliverPdf(createShoppingPdf(plans.shopping.label || "Liste de courses", plans.shopping.items), "liste-de-courses.pdf").catch((error: unknown) => modal.error(error));
          }}
        >
          <Printer aria-hidden className="size-5" />
          Imprimer
        </Button>
        {shown.length > 0 && (
          <Button
            type="button"
            variant={shown.every((item) => item.checked) ? "primary" : "secondary"}
            onClick={() =>
              void (async () => {
                const confirmed = await modal.confirm({
                  title: "Vider la liste ?",
                  body: "Les articles à acheter sont retirés. Ceux déjà à la maison restent de côté.",
                  confirmLabel: "Vider",
                });
                if (confirmed) await plans.clearShopping();
              })()
            }
          >
            <Trash2 aria-hidden className="size-5" />
            Vider la liste
          </Button>
        )}
      </div>
      <p className="hidden print:block">
        {plans.shopping.label || "Liste de courses"} · {formatDay(mondayOf(new Date()))}
      </p>
      {shown.length === 0 ? (
        <p className="text-ink-soft">Aucun article à acheter. Générez la liste depuis le menu ou la semaine, ou ajoutez une ligne.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2">
              <input type="checkbox" className="size-5 accent-[var(--gold)]" checked={item.checked} aria-label={`Cocher ${item.name}`} onChange={() => void plans.toggleShopping(item.id)} />
              <span className={`flex-1 ${item.checked ? "text-ink-soft line-through" : ""}`}>
                <strong className="font-semibold">{formatAmount(item.quantity, item.unit)}</strong> {formatAmount(item.quantity, item.unit) ? "" : ""}
                {item.name}
                {item.manual ? <span className="ml-2 text-xs text-ink-soft">ajouté</span> : null}
              </span>
              <button type="button" className="no-print inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm text-ink-soft hover:text-ink" onClick={() => void (item.manual ? plans.removeManual(item.id) : plans.markAtHome(item.id, true))}>
                {item.manual ? <Trash2 aria-hidden className="size-4" /> : <House aria-hidden className="size-4" />}
                {item.manual ? "Retirer" : "Déjà à la maison"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {atHome.length > 0 && (
        <section className="no-print rounded-2xl border border-line bg-abyss px-3 py-2">
          <button type="button" className="flex min-h-11 w-full items-center gap-2 py-1 text-left font-semibold" aria-expanded={homeOpen} onClick={() => setHomeOpen((open) => !open)}>
            {homeOpen ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
            Déjà à la maison ({atHome.length})
          </button>
          {homeOpen && (
            <ul className="flex flex-col gap-2 pb-2">
              {atHome.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-ink-soft">
                  <span>
                    <strong className="font-semibold">{formatAmount(item.quantity, item.unit)}</strong> {item.name}
                  </span>
                  <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm" onClick={() => void plans.markAtHome(item.id, false)}>
                    <RotateCcw aria-hidden className="size-4" />
                    Remettre
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <form
        className="no-print grid gap-2 sm:grid-cols-[1fr_6rem_6rem_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = quantity.trim() ? Number(quantity.replace(",", ".")) : null;
          void plans.addManual(name, parsed != null && Number.isFinite(parsed) ? parsed : null, unit).then(() => {
            setName("");
            setQuantity("");
            setUnit("");
          });
        }}
      >
        <input className={input} value={name} onChange={(event) => setName(event.target.value)} placeholder="Article à ajouter" aria-label="Article" />
        <input className={input} value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Qté" inputMode="decimal" aria-label="Quantité" />
        <input className={input} value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="Unité" aria-label="Unité" />
        <Button type="submit" disabled={!name.trim()}>
          Ajouter
        </Button>
      </form>
    </Page>
  );
}
