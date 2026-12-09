import { ChevronDown, ChevronRight, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { childrenOf, rootsOf } from "@/lib/sections";
import type { Category } from "@/lib/types";
import { useLibrary } from "@/services/library";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { iconButton } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

const OPEN_KEY = "miambox-sections-open";

function readOpen(): Set<string> {
  try {
    const raw = localStorage.getItem(OPEN_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

export function SectionManager() {
  useTitle("Sections");
  const library = useLibrary();
  const modal = useModal();
  const [busy, setBusy] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(readOpen);

  const remember = (next: Set<string>) => {
    setOpenIds(next);
    localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
  };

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

  const renderBranch = (section: Category, depth: number) => {
    const children = childrenOf(library.categories, section.id);
    const siblings = (section.parentId ? childrenOf(library.categories, section.parentId) : rootsOf(library.categories));
    const index = siblings.findIndex((item) => item.id === section.id);
    const open = openIds.has(section.id);
    const parent = depth === 0;
    return (
      <li key={section.id} className="flex flex-col gap-2">
        <div
          className={`flex flex-wrap items-center gap-2 rounded-2xl border px-3 py-2 ${parent ? "border-line border-l-4 border-l-gold bg-surface" : "border-line bg-abyss"}`}
          style={{ marginLeft: depth * 20 }}
        >
          <span className="flex min-w-[min(100%,14rem)] flex-1 items-center gap-1">
            {children.length > 0 ? (
              <button
                type="button"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl"
                aria-expanded={open}
                aria-label={open ? `Replier ${section.name}` : `Déplier ${section.name}`}
                onClick={() => {
                  const next = new Set(openIds);
                  if (open) next.delete(section.id);
                  else next.add(section.id);
                  remember(next);
                }}
              >
                {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
              </button>
            ) : (
              <span className="size-11 shrink-0" />
            )}
            <span className={parent ? "font-display text-xl font-semibold" : "font-medium"}>{section.name}</span>
          </span>
          <span className="ml-auto flex shrink-0">
            <button
              type="button"
              className={iconButton}
              aria-label={`Monter ${section.name}`}
              disabled={busy || index <= 0}
              onClick={() => void run(() => library.moveSection(section, -1))}
            >
              <ChevronUp aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label={`Descendre ${section.name}`}
              disabled={busy || index < 0 || index >= siblings.length - 1}
              onClick={() => void run(() => library.moveSection(section, 1))}
            >
              <ChevronDown aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label={`Ajouter sous ${section.name}`}
              onClick={() =>
                void run(async () => {
                  const name = await askName("Nouvelle sous-section", `Elle sera rangée dans ${section.name}.`);
                  if (!name) return;
                  await library.addSection(name, section.id);
                  const next = new Set(openIds);
                  next.add(section.id);
                  remember(next);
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
        {open && children.length > 0 && <ul className="flex flex-col gap-2">{children.map((child) => renderBranch(child, depth + 1))}</ul>}
      </li>
    );
  };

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
