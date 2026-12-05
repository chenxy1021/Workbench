"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "workbench-theme";

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  const query = window.matchMedia("(prefers-color-scheme: light)");
  const handleMediaChange = () => {
    // In "system" mode the stored value does not change, but the effective
    // theme does — re-apply the DOM classes before notifying React.
    applyTheme(readStoredTheme());
    listener();
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    applyTheme(readStoredTheme());
    listener();
  };

  window.addEventListener("storage", handleStorage);
  query.addEventListener("change", handleMediaChange);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
    query.removeEventListener("change", handleMediaChange);
  };
}

function readStoredTheme(): Theme {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system"
    ? stored
    : "system";
}

function getSnapshot(): Theme {
  return readStoredTheme();
}

function getServerSnapshot(): Theme {
  return "system";
}

function prefersLight(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: light)").matches
  );
}

export function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme === "system") return prefersLight() ? "light" : "dark";
  return theme;
}

export function applyTheme(theme: Theme): ResolvedTheme {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.classList.toggle("light", resolved === "light");
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  return resolved;
}

export function useTheme() {
  // The theme lives in localStorage + the OS media query, so it is an
  // external store: subscribing keeps the UI in sync without setState in an
  // effect (which would cause a cascading render on mount).
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const resolvedTheme = resolveTheme(theme);

  // Keep the DOM in sync with React state.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    emit();
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolveTheme(theme) === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  return { theme, resolvedTheme, setTheme, toggleTheme };
}
