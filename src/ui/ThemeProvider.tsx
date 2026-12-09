import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemeSetting = "light" | "dark" | "system";

interface ThemeValue {
  setting: ThemeSetting;
  resolved: "light" | "dark";
  cycle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);
const STORAGE_KEY = "miambox-theme";

function readSetting(): ThemeSetting {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function resolveTheme(setting: ThemeSetting): "light" | "dark" {
  if (setting === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return setting;
}

function applyTheme(resolved: "light" | "dark") {
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0a1f44" : "#f4f1ea");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [setting, setSetting] = useState<ThemeSetting>(readSetting);
  const [resolved, setResolved] = useState<"light" | "dark">(() => resolveTheme(readSetting()));

  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(setting);
      setResolved(next);
      applyTheme(next);
    };
    apply();
    localStorage.setItem(STORAGE_KEY, setting);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [setting]);

  const value = useMemo<ThemeValue>(
    () => ({
      setting,
      resolved,
      cycle: () => setSetting((current) => (current === "system" ? "light" : current === "light" ? "dark" : "system")),
    }),
    [resolved, setting],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme doit être utilisé dans ThemeProvider");
  return value;
}
