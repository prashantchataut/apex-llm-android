"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { haptic } from "@/lib/haptics";
import { useAppearance, type Resolved } from "@/lib/appearance";
import { DEFAULT_PREFS, THEME_STORAGE_KEY, isThemeId, type ModePref, type ThemeId } from "@/lib/themes";
import { invokeNative } from "@/lib/native";

interface ThemeCtx {
  theme: ThemeId;
  mode: ModePref;
  resolved: Resolved;
  setTheme: (t: ThemeId) => void;
  setMode: (m: ModePref) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

function readTheme(): ThemeId {
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? "null") as { theme?: unknown } | null;
    return isThemeId(raw?.theme) ? raw.theme : DEFAULT_PREFS.theme;
  } catch {
    return DEFAULT_PREFS.theme;
  }
}

/** Brand palette (data-theme). Light/dark is owned by lib/appearance.ts, which also follows the OS in real time. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const ap = useAppearance();
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_PREFS.theme);

  useEffect(() => {
    setThemeState(readTheme());
    if (!localStorage.getItem(THEME_STORAGE_KEY)) {
      void invokeNative<string>("settings_get", { key: "theme" }).then((raw) => {
        try {
          const p = raw ? (JSON.parse(raw) as { theme?: unknown }) : null;
          if (isThemeId(p?.theme)) setThemeState(p.theme);
        } catch {
          /* ignore corrupt native copy */
        }
      });
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const value = useMemo<ThemeCtx>(
    () => ({
      theme,
      mode: ap.mode,
      resolved: ap.resolved,
      setTheme: (t) => {
        haptic("detentClick");
        setThemeState(t);
        const payload = JSON.stringify({ theme: t, mode: ap.mode });
        try {
          localStorage.setItem(THEME_STORAGE_KEY, payload);
        } catch {
          /* private mode */
        }
        void invokeNative("settings_set", { key: "theme", value: payload });
      },
      setMode: (m) => {
        haptic("detentClick");
        ap.setMode(m);
      },
    }),
    [theme, ap],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTheme must be used inside <ThemeProvider>");
  return v;
}
