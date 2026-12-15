import { useLayoutEffect, useState, useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type CanvasTheme = Exclude<ThemePreference, "system">;

const themeKey = "graph-in-the-lab.appearance";
const query = "(prefers-color-scheme: dark)";

function readPreference(): ThemePreference {
  try {
    const preference = localStorage.getItem(themeKey);
    if (preference === "light" || preference === "dark") return preference;
  } catch {
    // The theme remains usable if browser storage is disabled.
  }
  return "system";
}

function subscribeToColorScheme(listener: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(query);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function systemTheme(): CanvasTheme {
  return typeof window.matchMedia === "function" &&
    window.matchMedia(query).matches
    ? "dark"
    : "light";
}

export function useWorkbenchTheme() {
  const [preference, setPreference] = useState(readPreference);
  const system = useSyncExternalStore(subscribeToColorScheme, systemTheme);
  const theme = preference === "system" ? system : preference;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  function choose(next: ThemePreference) {
    setPreference(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // Changing the active theme does not depend on saving the preference.
    }
  }

  return { theme, preference, choose };
}
