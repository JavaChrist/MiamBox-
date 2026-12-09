import { BookOpen, CalendarDays, CircleUser, CloudOff, LogOut, Menu, Monitor, Moon, Refrigerator, ShoppingCart, Sun, Upload, Users, UtensilsCrossed, X, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { WelcomeSeed } from "@/features/recipes/WelcomeSeed";
import { useAuth } from "@/services/auth";
import { AccountAvatar } from "./AccountAvatar";
import { useFamily } from "@/services/family";
import { subscribeStoreStatus } from "@/services/store-status";
import { useModal } from "./modal/ModalProvider";
import { useTheme } from "./ThemeProvider";

const LINKS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: "/", label: "Couverture", icon: BookOpen, end: true },
  { to: "/livre", label: "Le Livre", icon: BookOpen },
  { to: "/sections", label: "Sections", icon: BookOpen },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed },
  { to: "/frigo", label: "Frigo", icon: Refrigerator },
  { to: "/planning", label: "Semaine", icon: CalendarDays },
  { to: "/courses", label: "Courses", icon: ShoppingCart },
  { to: "/importer", label: "Importer", icon: Upload },
  { to: "/famille", label: "Famille", icon: Users },
  { to: "/compte", label: "Compte", icon: CircleUser },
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
  const auth = useAuth();
  const modal = useModal();
  const online = useOnline();
  const [storeIssue, setStoreIssue] = useState<string | null>(null);
  useEffect(() => subscribeStoreStatus(setStoreIssue), []);
  const { incoming } = useFamily();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const cover = location.pathname === "/";
  const ThemeIcon = setting === "light" ? Sun : setting === "dark" ? Moon : Monitor;

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh pb-[env(safe-area-inset-bottom)]">
      <header
        className={`no-print z-30 flex items-center justify-between px-3 pt-[env(safe-area-inset-top)] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${cover ? "absolute inset-x-0 top-0 bg-transparent" : "sticky top-0 border-b border-line bg-deep"}`}
      >
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-gold"
          aria-label="Ouvrir le menu"
          onClick={() => setOpen(true)}
        >
          <Menu aria-hidden className="size-5" />
        </button>
        {!cover && (
          <NavLink to="/" aria-label="Couverture" className="font-display text-lg font-semibold focus-visible:outline-2 focus-visible:outline-gold">
            MiamBox
          </NavLink>
        )}
        <NavLink
          to="/compte"
          aria-label="Mon compte"
          className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-gold"
        >
          <AccountAvatar
            key={`${auth.profile?.photoURL ?? ""}|${auth.user?.photoURL ?? ""}`}
            name={auth.profile?.displayName || auth.user?.displayName || ""}
            email={auth.user?.email ?? auth.profile?.email ?? ""}
            photo={auth.profile?.photoURL || auth.user?.photoURL || ""}
          />
        </NavLink>
      </header>
      {!online && (
        <p className="no-print flex items-center justify-center gap-2 bg-gold-soft px-4 py-2 text-sm text-ink">
          <CloudOff aria-hidden className="size-4" />
          Hors ligne : les recettes déjà ouvertes restent disponibles.
        </p>
      )}
      {auth.bootError && (
        <p className="no-print px-4 py-2 text-center text-sm text-ink bg-gold-soft">{auth.bootError}</p>
      )}
      {online && storeIssue && (
        <p className="no-print flex items-center justify-center gap-2 bg-gold-soft px-4 py-2 text-center text-sm text-ink">
          <CloudOff aria-hidden className="size-4 shrink-0" />
          {storeIssue}
        </p>
      )}
      <Outlet />
      <WelcomeSeed />
      {open && (
        <div className="no-print fixed inset-0 z-50 flex" role="presentation">
          <button type="button" className="absolute inset-0 bg-[var(--overlay)]" aria-label="Fermer le menu" onClick={() => setOpen(false)} />
          <nav aria-label="Menu" className="relative flex h-full w-[min(20rem,88vw)] flex-col gap-2 bg-deep p-4 pt-[max(1rem,env(safe-area-inset-top))] shadow-2xl">
            <div className="flex items-center justify-between">
              <p className="font-display text-2xl">MiamBox</p>
              <button type="button" className="flex size-11 items-center justify-center rounded-full" aria-label="Fermer" onClick={() => setOpen(false)}>
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <ul className="mt-4 flex flex-col">
              {LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-xl px-3 ${isActive ? "bg-gold-soft font-semibold text-gold" : "text-ink"}`}
                    >
                      <Icon aria-hidden className="size-5" />
                      {item.label}
                      {item.to === "/famille" && incoming.length > 0 && <span className="ml-auto size-2 rounded-full bg-gold-solid" aria-label="Invitation en attente" />}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="mt-auto flex min-h-12 items-center gap-3 rounded-xl px-3 text-ink"
              onClick={() =>
                void (async () => {
                  const confirmed = await modal.confirm({
                    title: "Se déconnecter ?",
                    body: "Vos recettes restent dans le livre. Vous pourrez vous reconnecter ensuite.",
                    confirmLabel: "Se déconnecter",
                  });
                  if (confirmed) await auth.signOutUser();
                })()
              }
            >
              <LogOut aria-hidden className="size-5" />
              Déconnexion
            </button>
            <button type="button" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-ink" aria-label={THEME_LABEL[setting]} onClick={cycle}>
              <ThemeIcon aria-hidden className="size-5" />
              {setting === "light" ? "Thème clair" : setting === "dark" ? "Thème sombre" : "Thème du système"}
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}
