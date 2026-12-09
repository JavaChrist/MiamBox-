import type { Category } from "./types.js";
import { fold } from "./units.js";

export interface SectionNode {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

/** Arborescence du livre. Les identifiants sont stables pour la migration. */
export const SECTION_TREE: SectionNode[] = [
  { id: "section-entrees", name: "Entrées", parentId: null, sortOrder: 0 },
  { id: "section-entrees-chaudes", name: "Chaudes", parentId: "section-entrees", sortOrder: 0 },
  { id: "section-entrees-froides", name: "Froides", parentId: "section-entrees", sortOrder: 1 },
  { id: "section-plats", name: "Plats", parentId: null, sortOrder: 1 },
  { id: "section-plats-viande", name: "Viande", parentId: "section-plats", sortOrder: 0 },
  { id: "section-plats-poissons", name: "Poissons", parentId: "section-plats", sortOrder: 1 },
  { id: "section-plats-vegetarien", name: "Végétarien", parentId: "section-plats", sortOrder: 2 },
  { id: "section-plats-gibier", name: "Gibier", parentId: "section-plats", sortOrder: 3 },
  { id: "section-specialites", name: "Spécialités", parentId: null, sortOrder: 2 },
  { id: "section-accompagnements", name: "Accompagnements", parentId: null, sortOrder: 3 },
  { id: "section-desserts", name: "Desserts", parentId: null, sortOrder: 4 },
  { id: "section-patisserie", name: "Pâtisserie", parentId: null, sortOrder: 5 },
  { id: "section-patisserie-tartes", name: "Tartes", parentId: "section-patisserie", sortOrder: 0 },
  { id: "section-patisserie-gateaux", name: "Gâteaux", parentId: "section-patisserie", sortOrder: 1 },
  { id: "section-patisserie-noel", name: "Gâteaux de Noël", parentId: "section-patisserie", sortOrder: 2 },
];

export const SECTION_NAMES = SECTION_TREE.map((node) => node.name);

/** Anciennes catégories plates, vers la section du nouveau livre. */
export const LEGACY_SECTION_ID: Record<string, string> = {
  entrees: "section-entrees",
  soupes: "section-entrees-chaudes",
  viandes: "section-plats-viande",
  viande: "section-plats-viande",
  poissons: "section-plats-poissons",
  poisson: "section-plats-poissons",
  vegetarien: "section-plats-vegetarien",
  gibier: "section-plats-gibier",
  accompagnements: "section-accompagnements",
  desserts: "section-desserts",
  gateaux: "section-patisserie-gateaux",
  specialites: "section-specialites",
  "gateaux de noel": "section-patisserie-noel",
  "patisserie (tartes et gateaux)": "section-patisserie-tartes",
  tartes: "section-patisserie-tartes",
  chaudes: "section-entrees-chaudes",
  froides: "section-entrees-froides",
  patisserie: "section-patisserie",
  plats: "section-plats",
};

const byId = new Map(SECTION_TREE.map((node) => [node.id, node]));

export function sectionName(id: string): string {
  return byId.get(id)?.name ?? "";
}

export function legacySectionId(name: string): string | null {
  return LEGACY_SECTION_ID[fold(name)] ?? null;
}

export function rootsOf(sections: Category[]): Category[] {
  return sections.filter((section) => !section.parentId).sort(byOrder);
}

export function childrenOf(sections: Category[], parentId: string): Category[] {
  return sections.filter((section) => section.parentId === parentId).sort(byOrder);
}

export function descendantIds(sections: Category[], id: string): string[] {
  const ids: string[] = [];
  const walk = (parentId: string) => {
    for (const child of childrenOf(sections, parentId)) {
      ids.push(child.id);
      walk(child.id);
    }
  };
  walk(id);
  return ids;
}

/** Déplace une section parmi ses voisines. null si le déplacement est impossible. */
export function reorderSiblings<T extends { id: string }>(items: T[], id: string, direction: -1 | 1): T[] | null {
  const index = items.findIndex((item) => item.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return null;
  const next = items.slice();
  const [item] = next.splice(index, 1);
  if (!item) return null;
  next.splice(target, 0, item);
  return next;
}

function byOrder(a: Category, b: Category): number {
  return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "fr");
}

export function isKnownSection(sections: Category[], id: string | null): boolean {
  return Boolean(id && sections.some((section) => section.id === id));
}

/** Toutes les sections, y compris au-delà du premier niveau, avec leur filiation. */
export function sectionOptions(sections: Category[]): { id: string; label: string }[] {
  const options: { id: string; label: string }[] = [];
  const walk = (parentId: string | null, prefix: string[]) => {
    const nodes = parentId ? childrenOf(sections, parentId) : rootsOf(sections);
    for (const node of nodes) {
      const path = [...prefix, node.name];
      options.push({ id: node.id, label: path.join(" · ") });
      walk(node.id, path);
    }
  };
  walk(null, []);
  return options;
}
