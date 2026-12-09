import { BookOpen, CalendarDays, CircleUser, CloudOff, Monitor, Moon, ShoppingCart, Sun, Users, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useFamily } from "@/services/family";
import { WelcomeSeed } from "@/features/recipes/WelcomeSeed";
import { useTheme } from "./ThemeProvider";

const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/recettes", label: "Recettes", icon: BookOpen },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed },
  { to: "/planning", label: "Semaine", icon: CalendarDays },
  { to: "/courses", label: "Courses", icon: ShoppingCart },
  { to: "/famille", label: "Famille", icon: Users },
];

const THEME_LABEL = { system: "Thème : suivre le système", light: "Thème : clair", dark: "Thème : sombre" } as const;

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);
  return online;
}

export function Layout() {
  const { setting, cycle } = useTheme();
  const online = useOnline();
  const { incoming } = useFamily();
  const ThemeIcon = setting === "light" ? Sun : setting === "dark" ? Moon : Monitor;

  return (
    <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-10">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-deep">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <NavLink to="/recettes" className="flex min-h-12 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-gold">
            <img src="/icons/logo.svg" alt="" width={44} height={44} className="size-11 rounded-xl" />
            <span className="font-display text-2xl font-semibold">MiamBox</span>
          </NavLink>
          <nav aria-label="Sections" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavItem item={item} badge={item.to === "/famille" && incoming.length > 0} />
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-1">
            <button type="button" className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-gold" aria-label={THEME_LABEL[setting]} onClick={cycle}>
              <ThemeIcon aria-hidden className="size-5" />
            </button>
            <NavLink to="/compte" aria-label="Compte" className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-gold">
              <CircleUser aria-hidden className="size-6" />
            </NavLink>
          </div>
        </div>
        {!online && (
          <p className="flex items-center justify-center gap-2 bg-gold-soft px-4 py-2 text-sm text-ink">
            <CloudOff aria-hidden className="size-4" />
            Hors ligne : les recettes déjà ouvertes restent disponibles.
          </p>
        )}
      </header>
      <Outlet />
      <WelcomeSeed />
      <nav aria-label="Sections" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-deep pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavItem item={item} compact badge={item.to === "/famille" && incoming.length > 0} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function NavItem({ item, compact = false, badge = false }: { item: (typeof NAV)[number]; compact?: boolean; badge?: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        `relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs focus-visible:outline-2 focus-visible:outline-gold ${
          compact ? "" : "min-h-11 flex-row gap-2 px-3 text-base"
        } ${isActive ? "font-semibold text-gold" : "text-ink-soft hover:text-ink"}`
      }
    >
      {({ isActive }) => (
        <>
          {compact && isActive && <span aria-hidden className="absolute inset-x-1/4 top-0 h-0.5 rounded-full bg-gold-solid" />}
          <Icon aria-hidden className={compact ? "size-6" : "size-5"} strokeWidth={isActive ? 2.4 : 1.8} />
          {item.label}
          {badge && <span aria-label="Invitation en attente" className="absolute top-2 right-3 size-2 rounded-full bg-gold-solid" />}
        </>
      )}
    </NavLink>
  );
}
