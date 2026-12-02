/** Theme registry. Palettes live in packages/design-system/tokens.css; this file only names them. */
export type ThemeId = "obsidian" | "visionos" | "swiss" | "reasoning" | "graphite" | "paper";
export type ModePref = "system" | "light" | "dark";
export type Mode = "light" | "dark";

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  archetype: "A" | "B" | "C" | "D" | "Clean";
}

export const THEMES: ThemeMeta[] = [
  { id: "obsidian", name: "Obsidian", tagline: "Black, violet glow", archetype: "A" },
  { id: "visionos", name: "Vision", tagline: "Frosted, cool blue", archetype: "B" },
  { id: "swiss", name: "Swiss", tagline: "Grid, signal red", archetype: "C" },
  { id: "reasoning", name: "Reasoning", tagline: "Cobalt canvas", archetype: "D" },
  { id: "graphite", name: "Graphite", tagline: "Neutral, quiet", archetype: "Clean" },
  { id: "paper", name: "Paper", tagline: "Warm, editorial", archetype: "Clean" },
];

export const MODES: { id: ModePref; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export interface ThemePrefs {
  theme: ThemeId;
  mode: ModePref;
}

export const DEFAULT_PREFS: ThemePrefs = { theme: "obsidian", mode: "system" };
export const THEME_STORAGE_KEY = "apex.theme.v1";

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === "string" && THEMES.some((t) => t.id === v);
}
export function isModePref(v: unknown): v is ModePref {
  return v === "system" || v === "light" || v === "dark";
}

/**
 * Runs before first paint (inlined in <head>) so there is no flash of the wrong theme.
 * Keep dependency-free; it is stringified.
 */
export const NO_FLASH_SCRIPT = `(function(){try{var ids=${JSON.stringify(
  THEMES.map((t) => t.id),
)};var p=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||"null")||{};var t=ids.indexOf(p.theme)>-1?p.theme:"obsidian";var m=localStorage.getItem("apex.calm.mode");var r=m==="light"||m==="dark"?m:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");var d=document.documentElement;d.dataset.theme=t;d.dataset.mode=r;d.dataset.cmode=r;d.classList.toggle("dark",r==="dark");d.style.colorScheme=r;var c=document.querySelector('meta[name="theme-color"]');if(c)c.setAttribute("content",r==="dark"?"#0a0b0f":"#f8f9fa")}catch(e){}})();`;
