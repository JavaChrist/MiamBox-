import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useLibrary } from "@/services/library";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { iconButton, input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function CategoryManager() {
  useTitle("Catégories");
  const library = useLibrary();
  const modal = useModal();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      await modal.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Catégories" lede="Elles organisent votre livre. Les recettes partagées gardent le nom affiché." back={{ to: "/recettes", label: "Recettes" }}>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await library.addCategory(name);
            setName("");
          });
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Nouvelle catégorie</span>
          <input className={input} value={name} onChange={(event) => setName(event.target.value)} placeholder="Nouvelle catégorie" />
        </label>
        <Button type="submit" disabled={busy || !name.trim()}>
          <Plus aria-hidden className="size-5" />
          Créer
        </Button>
      </form>
      <ul className="flex flex-col gap-2">
        {library.categories.map((category) => (
          <li key={category.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
            <span className="font-semibold">{category.name}</span>
            <span className="flex">
              <button
                type="button"
                className={iconButton}
                aria-label={`Renommer ${category.name}`}
                onClick={() =>
                  void run(async () => {
                    const next = await modal.prompt({
                      title: "Renommer la catégorie",
                      body: "Le nouveau nom sera aussi mis à jour sur vos recettes.",
                      label: "Nom",
                      defaultValue: category.name,
                      confirmLabel: "Renommer",
                    });
                    if (!next || next === category.name) return;
                    await library.renameCategory(category, next);
                  })
                }
              >
                <Pencil aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                className={iconButton}
                aria-label={`Supprimer ${category.name}`}
                onClick={() =>
                  void run(async () => {
                    const confirmed = await modal.destructive({
                      title: `Supprimer «\u00a0${category.name}\u00a0» ?`,
                      body: "Les recettes de cette catégorie passeront dans Sans catégorie. Elles ne sont pas effacées.",
                    });
                    if (!confirmed) return;
                    await library.removeCategory(category);
                  })
                }
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </Page>
  );
}
