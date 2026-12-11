import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addDays, mondayOf } from "@/lib/dates";
import { addManualItem, applyShoppingReview, buildShoppingList } from "@/lib/shopping";
import { emptyWeek, type MealId, type MenuRole, type MenuState, type ShoppingItem, type ShoppingState, type WeekState } from "@/lib/types";
import type { MergeLine } from "@/lib/units";
import { useAuth } from "./auth";
import { db, requireDb } from "./firebase";
import { menuFrom, shoppingFrom, weekFrom } from "./mappers";
import { reportStoreStatus } from "./store-status";

interface PlansValue {
  menu: MenuState;
  shopping: ShoppingState;
  weekStart: string;
  week: WeekState;
  setWeekStart: (next: string) => void;
  shiftWeek: (delta: number) => void;
  setMenuPeople: (people: number) => Promise<void>;
  addToMenu: (recipeId: string, role: MenuRole) => Promise<void>;
  removeFromMenu: (recipeId: string) => Promise<void>;
  setMenuRole: (recipeId: string, role: MenuRole) => Promise<void>;
  setMenuItemPeople: (recipeId: string, people: number | null) => Promise<void>;
  setWeekPeople: (people: number) => Promise<void>;
  assignSlot: (date: string, meal: MealId, recipeId: string | null) => Promise<void>;
  rebuildShopping: (lines: MergeLine[], label: string, source: "menu" | "week") => Promise<void>;
  toggleShopping: (id: string) => Promise<void>;
  markAtHome: (id: string, atHome: boolean) => Promise<void>;
  addManual: (name: string, quantity: number | null, unit: string) => Promise<void>;
  removeManual: (id: string) => Promise<void>;
  clearShopping: () => Promise<void>;
  reviewShopping: (visible: ShoppingItem[], groups: { name: string; indexes: number[] }[]) => Promise<number>;
}

const PlansContext = createContext<PlansValue | null>(null);

export function PlansProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [menu, setMenu] = useState<MenuState>({ people: 4, items: [] });
  const [shopping, setShopping] = useState<ShoppingState>({ label: "", source: null, updatedAt: 0, items: [] });
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [week, setWeek] = useState<WeekState>(() => emptyWeek(weekStart));
  const menuRef = useRef(menu);
  const shoppingRef = useRef(shopping);
  const weekRef = useRef(week);
  menuRef.current = menu;
  shoppingRef.current = shopping;
  weekRef.current = week;

  useEffect(() => {
    if (!db || !uid) return;
    const stopMenu = onSnapshot(doc(db, "users", uid, "data", "menu"), (snap) => {
      reportStoreStatus(null);
      setMenu(menuFrom(snap.data()));
    }, (error) => reportStoreStatus(error));
    const stopShopping = onSnapshot(doc(db, "users", uid, "data", "shopping"), (snap) => {
      reportStoreStatus(null);
      setShopping(shoppingFrom(snap.data()));
    }, (error) => reportStoreStatus(error));
    return () => {
      stopMenu();
      stopShopping();
    };
  }, [uid]);

  useEffect(() => {
    if (!db || !uid) return;
    return onSnapshot(doc(db, "users", uid, "weeks", weekStart), (snap) => {
      reportStoreStatus(null);
      setWeek(weekFrom(weekStart, snap.data()));
    }, (error) => reportStoreStatus(error));
  }, [uid, weekStart]);

  const value = useMemo<PlansValue>(() => {
    const currentUid = uid ?? "";
    const writeMenu = async (next: MenuState) => {
      setMenu(next);
      await setDoc(doc(requireDb(), "users", currentUid, "data", "menu"), next);
    };
    const writeShopping = async (next: ShoppingState) => {
      setShopping(next);
      await setDoc(doc(requireDb(), "users", currentUid, "data", "shopping"), next);
    };
    const writeWeek = async (next: WeekState) => {
      setWeek(next);
      await setDoc(doc(requireDb(), "users", currentUid, "weeks", next.weekStart), next);
    };
    return {
      menu,
      shopping,
      weekStart,
      week,
      setWeekStart,
      shiftWeek: (delta) => setWeekStart((current) => addDays(current, delta * 7)),
      setMenuPeople: (people) => writeMenu({ ...menuRef.current, people: Math.max(1, people) }),
      async addToMenu(recipeId, role) {
        const current = menuRef.current;
        if (current.items.some((item) => item.recipeId === recipeId)) return;
        await writeMenu({ ...current, items: [...current.items, { recipeId, role, people: null }] });
      },
      removeFromMenu: (recipeId) => writeMenu({ ...menuRef.current, items: menuRef.current.items.filter((item) => item.recipeId !== recipeId) }),
      setMenuRole: (recipeId, role) =>
        writeMenu({
          ...menuRef.current,
          items: menuRef.current.items.map((item) => (item.recipeId === recipeId ? { ...item, role } : item)),
        }),
      setMenuItemPeople: (recipeId, people) =>
        writeMenu({
          ...menuRef.current,
          items: menuRef.current.items.map((item) => (item.recipeId === recipeId ? { ...item, people } : item)),
        }),
      setWeekPeople: (people) => writeWeek({ ...weekRef.current, people: Math.max(1, people) }),
      async assignSlot(date, meal, recipeId) {
        const current = weekRef.current;
        const day = { ...(current.slots[date] ?? {}) };
        if (recipeId) day[meal] = recipeId;
        else delete day[meal];
        await writeWeek({ ...current, slots: { ...current.slots, [date]: day } });
      },
      rebuildShopping: (lines, label, source) => writeShopping(buildShoppingList(lines, shoppingRef.current.items, label, source)),
      toggleShopping: (id) =>
        writeShopping({
          ...shoppingRef.current,
          items: shoppingRef.current.items.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)),
        }),
      markAtHome: (id, atHome) =>
        writeShopping({
          ...shoppingRef.current,
          items: shoppingRef.current.items.map((item) => (item.id === id ? { ...item, atHome, checked: false } : item)),
        }),
      addManual: async (name, quantity, unit) => {
        if (!name.trim()) return;
        await writeShopping(addManualItem(shoppingRef.current, name, quantity, unit));
      },
      removeManual: (id) => writeShopping({ ...shoppingRef.current, items: shoppingRef.current.items.filter((item) => item.id !== id) }),
      reviewShopping: async (visible, groups) => {
        const current = shoppingRef.current;
        const before = visible.length;
        const items = applyShoppingReview(current.items, visible, groups);
        const after = items.filter((item) => !item.atHome).length;
        if (after < before) {
          await writeShopping({ ...current, items, updatedAt: Date.now() });
        }
        return before - after;
      },
      clearShopping: () => {
        const kept = shoppingRef.current.items.filter((item) => item.atHome);
        return writeShopping({
          ...shoppingRef.current,
          label: kept.length ? shoppingRef.current.label : "",
          source: kept.length ? shoppingRef.current.source : null,
          items: kept,
          updatedAt: Date.now(),
        });
      },
    };
  }, [menu, shopping, uid, week, weekStart]);

  return <PlansContext value={value}>{children}</PlansContext>;
}

export function usePlans(): PlansValue {
  const value = useContext(PlansContext);
  if (!value) throw new Error("usePlans doit être utilisé dans PlansProvider");
  return value;
}
