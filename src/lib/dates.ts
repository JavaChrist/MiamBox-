import type { MealId } from "./types";

export function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function mondayOf(date: Date): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = copy.getDay();
  const diff = weekday === 0 ? -6 : 1 - weekday;
  copy.setDate(copy.getDate() + diff);
  return isoDate(copy);
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

const dayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const shortDayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" });

export function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return dayFormat.format(new Date(year, (month ?? 1) - 1, day ?? 1));
}

export function formatShortDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const label = shortDayFormat.format(new Date(year, (month ?? 1) - 1, day ?? 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function slotKey(date: string, meal: MealId): string {
  return `${date}:${meal}`;
}
