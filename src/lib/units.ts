import { createId } from "./id.js";
import type { Ingredient } from "./types.js";

export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const NAME_EXCEPTIONS = new Set(["pois", "radis", "mais", "jus", "anis", "brebis"]);

function singularToken(token: string): string {
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 3 && !NAME_EXCEPTIONS.has(token)) return token.slice(0, -1);
  return token;
}

const NAME_UNIT_WORDS = new Set(["piece", "gousse", "tranche", "pincee", "sachet", "boite", "verre", "kg", "mg", "ml", "cl", "g", "l"]);

/** Clé de fusion : accents, pluriel, « ou … » et « réduit en poudre » ignorés. */
export function nameKey(name: string): string {
  let key = fold(name).replace(/^d['’]/, "").replace(/^(de|d)\s+/, "");
  key = key.replace(/\breduites?\b/g, " ").replace(/\breduits?\b/g, " ");
  key = key.replace(/\s+/g, " ").trim();
  key = key.replace(/^(.+?)\s+ou\s+.+?\s+(en poudre)$/, "$1 $2");
  key = key.replace(/^\d+(?:[.,]\d+)?\s+/, "");
  return key
    .split(" ")
    .filter((word) => !NAME_UNIT_WORDS.has(fold(word)))
    .map((word) => word.split(/['’]/).map(singularToken).join("'"))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

type Dimension = "mass" | "volume" | "spoon" | "count";

interface UnitDef {
  dim: Dimension;
  factor: number;
  canonical: string;
}

const UNITS: Record<string, UnitDef> = {
  mg: { dim: "mass", factor: 0.001, canonical: "mg" },
  g: { dim: "mass", factor: 1, canonical: "g" },
  kg: { dim: "mass", factor: 1000, canonical: "g" },
  ml: { dim: "volume", factor: 1, canonical: "ml" },
  cl: { dim: "volume", factor: 10, canonical: "ml" },
  l: { dim: "volume", factor: 1000, canonical: "ml" },
  "c. à c.": { dim: "spoon", factor: 1, canonical: "c. à c." },
  "c. à s.": { dim: "spoon", factor: 3, canonical: "c. à c." },
  pièce: { dim: "count", factor: 1, canonical: "pièce" },
  gousse: { dim: "count", factor: 1, canonical: "gousse" },
  tranche: { dim: "count", factor: 1, canonical: "tranche" },
  pincée: { dim: "count", factor: 1, canonical: "pincée" },
  sachet: { dim: "count", factor: 1, canonical: "sachet" },
  boîte: { dim: "count", factor: 1, canonical: "boîte" },
  verre: { dim: "count", factor: 1, canonical: "verre" },
};

const ALIASES: [string, string][] = [
  ["kilogrammes", "kg"],
  ["kilogramme", "kg"],
  ["kilo", "kg"],
  ["kg", "kg"],
  ["grammes", "g"],
  ["gramme", "g"],
  ["gr", "g"],
  ["g", "g"],
  ["mg", "mg"],
  ["millilitres", "ml"],
  ["millilitre", "ml"],
  ["ml", "ml"],
  ["centilitres", "cl"],
  ["centilitre", "cl"],
  ["cl", "cl"],
  ["litres", "l"],
  ["litre", "l"],
  ["l", "l"],
  ["cuillères à soupe", "c. à s."],
  ["cuillère à soupe", "c. à s."],
  ["cuilleres a soupe", "c. à s."],
  ["cuillere a soupe", "c. à s."],
  ["c. à s.", "c. à s."],
  ["c.a.s.", "c. à s."],
  ["cas", "c. à s."],
  ["cs", "c. à s."],
  ["cuillères à café", "c. à c."],
  ["cuillère à café", "c. à c."],
  ["cuilleres a cafe", "c. à c."],
  ["cuillere a cafe", "c. à c."],
  ["c. à c.", "c. à c."],
  ["c.a.c.", "c. à c."],
  ["cac", "c. à c."],
  ["cc", "c. à c."],
  ["pièces", "pièce"],
  ["pièce", "pièce"],
  ["pieces", "pièce"],
  ["piece", "pièce"],
  ["gousses", "gousse"],
  ["gousse", "gousse"],
  ["tranches", "tranche"],
  ["tranche", "tranche"],
  ["pincées", "pincée"],
  ["pincée", "pincée"],
  ["pincees", "pincée"],
  ["pincee", "pincée"],
  ["sachets", "sachet"],
  ["sachet", "sachet"],
  ["boîtes", "boîte"],
  ["boîte", "boîte"],
  ["boites", "boîte"],
  ["boite", "boîte"],
  ["verres", "verre"],
  ["verre", "verre"],
];

function loose(value: string): string {
  return fold(value).replace(/\./g, "").replace(/\s+/g, " ").trim();
}

export function canonicalUnit(raw: string): string {
  const direct = fold(raw);
  const simplified = loose(raw);
  for (const [alias, canonical] of ALIASES) {
    if (direct === fold(alias) || simplified === loose(alias)) return canonical;
  }
  return raw.trim();
}

function unitDef(unit: string): UnitDef | null {
  if (!unit.trim()) return null;
  return UNITS[canonicalUnit(unit)] ?? null;
}

function dimensionKey(unit: string): string {
  const def = unitDef(unit);
  if (!def) return unit.trim() ? `raw:${fold(unit)}` : "plain";
  if (def.dim === "count") return `count:${def.canonical}`;
  return def.dim;
}

export function mergeKey(name: string, unit: string): string {
  return `${nameKey(name)}|${dimensionKey(unit)}`;
}

export interface MergeLine {
  name: string;
  quantity: number | null;
  unit: string;
}

export interface MergedLine {
  key: string;
  name: string;
  quantity: number | null;
  unit: string;
}

function preferName(candidate: string, current: string): boolean {
  const candidateHasAccent = candidate.normalize("NFD") !== candidate || /[A-ZÀ-Ý]/.test(candidate);
  const currentHasAccent = current.normalize("NFD") !== current || /[A-ZÀ-Ý]/.test(current);
  return candidateHasAccent && !currentHasAccent;
}

function displayFromBase(base: number, dim: Dimension, countUnit: string): { quantity: number; unit: string } {
  if (dim === "mass") {
    if (base >= 1000) return { quantity: base / 1000, unit: "kg" };
    if (base > 0 && base < 1) return { quantity: base * 1000, unit: "mg" };
    return { quantity: base, unit: "g" };
  }
  if (dim === "volume") {
    if (base >= 1000) return { quantity: base / 1000, unit: "l" };
    return { quantity: base, unit: "ml" };
  }
  if (dim === "spoon") {
    if (base >= 3 && base % 3 === 0) return { quantity: base / 3, unit: "c. à s." };
    return { quantity: base, unit: "c. à c." };
  }
  return { quantity: base, unit: countUnit };
}

export function mergeIngredients(lines: MergeLine[]): MergedLine[] {
  interface Group {
    key: string;
    name: string;
    dim: Dimension | "plain" | "raw";
    countUnit: string;
    base: number | null;
    rawUnit: string;
  }

  const groups = new Map<string, Group>();
  for (const line of lines) {
    const name = line.name.trim();
    if (!name) continue;
    const unit = line.unit ? canonicalUnit(line.unit) : "";
    const key = mergeKey(name, unit);
    let group = groups.get(key);
    if (!group) {
      const def = unitDef(unit);
      group = {
        key,
        name,
        dim: def?.dim ?? (unit ? "raw" : "plain"),
        countUnit: def?.dim === "count" ? def.canonical : "",
        base: null,
        rawUnit: def?.canonical && def.dim !== "mass" && def.dim !== "volume" && def.dim !== "spoon" ? def.canonical : unit,
      };
      groups.set(key, group);
    } else if (preferName(name, group.name)) {
      group.name = name;
    }

    if (line.quantity == null || !Number.isFinite(line.quantity)) continue;
    const def = unitDef(unit);
    const add = def ? line.quantity * def.factor : line.quantity;
    group.base = (group.base ?? 0) + add;
  }

  return [...groups.values()].map((group) => {
    if (group.base == null) return { key: group.key, name: group.name, quantity: null, unit: group.rawUnit };
    if (group.dim === "mass" || group.dim === "volume" || group.dim === "spoon" || group.dim === "count") {
      const shown = displayFromBase(group.base, group.dim, group.countUnit);
      return { key: group.key, name: group.name, quantity: shown.quantity, unit: shown.unit };
    }
    return { key: group.key, name: group.name, quantity: group.base, unit: group.rawUnit };
  });
}

/** Affiche une quantité isolée : les masses et volumes passent en kg ou en l au-delà de 1000. Les cuillères gardent leur unité. */
export function presentQuantity(quantity: number | null, unit: string): { quantity: number | null; unit: string } {
  const canonical = unit.trim() ? canonicalUnit(unit) : "";
  if (quantity == null || !Number.isFinite(quantity)) return { quantity: null, unit: canonical || unit.trim() };
  const def = unitDef(canonical);
  if (canonical === "pincée" || canonical === "branche") {
    return { quantity: quantity < 1 ? 1 : Math.round(quantity), unit: canonical };
  }
  if (!def || def.dim === "spoon" || def.dim === "count") return { quantity, unit: canonical || unit.trim() };
  const shown = displayFromBase(quantity * def.factor, def.dim, def.canonical);
  return { quantity: shown.quantity, unit: shown.unit };
}

const PLURALS: Record<string, string> = {
  pièce: "pièces",
  gousse: "gousses",
  tranche: "tranches",
  pincée: "pincées",
  sachet: "sachets",
  boîte: "boîtes",
  verre: "verres",
  branche: "branches",
  palet: "palets",
};

export function displayUnit(quantity: number | null, unit: string): string {
  if (!unit) return "";
  if (quantity != null && quantity > 1 && PLURALS[unit]) return PLURALS[unit];
  return unit;
}

export function scaleQuantity(quantity: number | null, factor: number): number | null {
  if (quantity == null || !Number.isFinite(quantity) || !Number.isFinite(factor)) return null;
  return quantity * factor;
}

function parseLeadingQuantity(input: string): { quantity: number | null; rest: string } {
  const mixed = input.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\b\s*(.*)$/);
  if (mixed?.[1] && mixed[2] && mixed[3]) {
    const whole = Number(mixed[1]);
    const numerator = Number(mixed[2]);
    const denominator = Number(mixed[3]);
    return { quantity: denominator ? whole + numerator / denominator : whole, rest: mixed[4] ?? "" };
  }
  const fraction = input.match(/^(\d+)\s*\/\s*(\d+)\b\s*(.*)$/);
  if (fraction?.[1] && fraction[2]) {
    const denominator = Number(fraction[2]);
    return { quantity: denominator ? Number(fraction[1]) / denominator : null, rest: fraction[3] ?? "" };
  }
  const number = input.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (number?.[1]) return { quantity: Number(number[1].replace(",", ".")), rest: number[2] ?? "" };
  return { quantity: null, rest: input };
}

function matchUnit(body: string): { canonical: string; rest: string } | null {
  const tokens = body.split(/\s+/).filter(Boolean);
  for (let count = Math.min(4, tokens.length); count >= 1; count -= 1) {
    const head = tokens.slice(0, count).join(" ");
    const direct = fold(head);
    const simplified = loose(head);
    for (const [alias, canonical] of ALIASES) {
      if (direct === fold(alias) || simplified === loose(alias)) {
        return { canonical, rest: tokens.slice(count).join(" ") };
      }
    }
  }
  return null;
}

export function parseIngredientLine(line: string): Ingredient {
  const original = line.replace(/\s+/g, " ").trim();
  const { quantity, rest } = parseLeadingQuantity(original);
  let body = rest.trim();
  let unit = "";
  if (quantity != null && body) {
    const found = matchUnit(body);
    if (found) {
      unit = found.canonical;
      body = found.rest;
    }
  }
  body = body.replace(/^(de\s+|d['’])/i, "").trim();
  return { id: createId(), quantity, unit, name: body || original };
}
