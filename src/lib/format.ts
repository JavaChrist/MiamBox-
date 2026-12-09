import { displayUnit, presentQuantity } from "./units";

/** Affichage des nombres à la française, arrondi de façon stable pour la cuisine. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  const decimals = abs >= 50 ? 0 : abs >= 10 ? 1 : 2;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  const text = rounded.toFixed(decimals);
  const trimmed = text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
  return trimmed.replace(".", ",");
}

export function formatAmount(quantity: number | null, unit: string): string {
  const presented = presentQuantity(quantity, unit);
  if (presented.quantity == null) return "";
  const number = formatNumber(presented.quantity);
  const shown = displayUnit(presented.quantity, presented.unit);
  return shown ? `${number} ${shown}` : number;
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes == null || minutes <= 0) return "0 min";
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (hours && rest) return `${hours} h ${rest.toString().padStart(2, "0")} min`;
  if (hours) return `${hours} h`;
  return `${rest} min`;
}

export function formatPeople(count: number): string {
  return count > 1 ? `${count} personnes` : `${count} personne`;
}
