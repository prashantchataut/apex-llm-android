"use client";

/**
 * One appearance store for the app AND the website.
 *   mode:     "system" (default) | "light" | "dark"   (persisted under apex.calm.mode)
 *   resolved: what is actually painted
 * It listens to `prefers-color-scheme` in real time while the mode is "system" and mirrors the result on <html>:
 *   class "dark", data-cmode, data-mode, color-scheme, <meta name="theme-color">.
 * (data-theme keeps naming the brand palette, e.g. "obsidian"; overwriting it would drop the palette tokens.)
 */
import { useSyncExternalStore } from "react";
import { readMode, writeMode, type CalmMode } from "./store";

export type Resolved = "light" | "dark";
export interface Appearance {
  mode: CalmMode;
  resolved: Resolved;
}

let snap: Appearance = { mode: "system", resolved: "light" };
let sysDark = false;
let ready = false;
const subs = new Set<() => void>();

const resolve = (m: CalmMode): Resolved => (m === "system" ? (sysDark ? "dark" : "light") : m);

function paint(r: Resolved) {
  const el = document.documentElement;
  el.classList.toggle("dark", r === "dark");
  el.dataset.cmode = r;
  el.dataset.mode = r;
  el.style.colorScheme = r;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = r === "dark" ? "#0a0b0f" : "#f8f9fa";
  const bars = (window as unknown as { ApexBars?: { set: (c: string, lightIcons: boolean) => void } }).ApexBars;
  bars?.set(r === "dark" ? "#0a0b0f" : "#f8f9fa", r === "dark");
}

function commit(mode: CalmMode) {
  const resolved = resolve(mode);
  if (snap.mode !== mode || snap.resolved !== resolved) {
    snap = { mode, resolved };
    subs.forEach((f) => f());
  }
  paint(resolved);
}

function init() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  sysDark = mq.matches;
  mq.addEventListener("change", () => {
    sysDark = mq.matches;
    commit(snap.mode);
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "apex.calm.mode") commit(readMode());
  });
  commit(readMode());
}

export function setAppearance(mode: CalmMode) {
  init();
  writeMode(mode);
  commit(mode);
}

function subscribe(f: () => void) {
  init();
  subs.add(f);
  return () => void subs.delete(f);
}
const getSnapshot = () => {
  init();
  return snap;
};
const serverSnapshot: Appearance = { mode: "system", resolved: "light" };

export function useAppearance(): Appearance & { setMode: (m: CalmMode) => void } {
  const a = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
  return { ...a, setMode: setAppearance };
}
