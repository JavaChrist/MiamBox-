import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { childrenOf, rootsOf } from "@/lib/sections";
import type { Category } from "@/lib/types";
import { useLibrary } from "@/services/library";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { iconButton } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function SectionManager() {
  useTitle("Sections");
  const library = useLibrary();
  const modal = useModal();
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

  const askName = (title: string, body: string, current = "") =>
    modal.prompt({ title, body, label: "Nom", defaultValue: current, confirmLabel: "Enregistrer" });

  const renderBranch = (section: Category, depth: number) => (
    <li key={section.id} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3 py-2" style={{ marginLeft: depth * 16 }}>
        <span className="font-semibold">{section.name}</span>
        <span className="flex">
          <button
            type="button"
            className={iconButton}
            aria-label={`Ajouter sous ${section.name}`}
            onClick={() =>
              void run(async () => {
                const name = await askName("Nouvelle sous-section", `Elle sera rangée dans ${section.name}.`);
                if (name) await library.addSection(name, section.id);
              })
            }
          >
            <Plus aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label={`Renommer ${section.name}`}
            onClick={() =>
              void run(async () => {
                const name = await askName("Renommer la section", "Le nom sera aussi mis à jour sur les recettes.", section.name);
                if (name && name !== section.name) await library.renameSection(section, name);
              })
            }
          >
            <Pencil aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label={`Supprimer ${section.name}`}
            onClick={() =>
              void run(async () => {
                const confirmed = await modal.destructive({
                  title: `Supprimer «\u00a0${section.name}\u00a0» ?`,
                  body: "Les recettes passent dans la section parente, ou hors section. Les sous-sections remontent d'un niveau.",
                });
                if (confirmed) await library.removeSection(section);
              })
            }
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </span>
      </div>
      {childrenOf(library.categories, section.id).length > 0 && <ul className="flex flex-col gap-2">{childrenOf(library.categories, section.id).map((child) => renderBranch(child, depth + 1))}</ul>}
    </li>
  );

  return (
    <Page title="Sections" lede="Le sommaire du livre. Chaque intercalaire peut contenir d'autres intercalaires." back={{ to: "/livre", label: "Le livre" }}>
      <Button
        type="button"
        disabled={busy}
        className="self-start"
        onClick={() =>
          void run(async () => {
            const name = await askName("Nouvelle section", "Elle apparaît comme un intercalaire du livre.");
            if (name) await library.addSection(name, null);
          })
        }
      >
        <Plus aria-hidden className="size-4" />
        Section
      </Button>
      <ul className="flex flex-col gap-2">{rootsOf(library.categories).map((section) => renderBranch(section, 0))}</ul>
    </Page>
  );
}
