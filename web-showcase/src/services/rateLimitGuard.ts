"use client";

import { useSyncExternalStore } from "react";
import { getAccess, isUnlocked } from "@/lib/access";
import { isNative } from "@/lib/native";

/**
 * Web Demo Quota Guard.
 *
 * Visitors on the public website get WEB_LIMIT complimentary cloud AI requests in total. The installed Android app
 * (native runtime) and visitors who unlocked an Apex API key are never limited, and neither are requests that run on
 * the visitor's own provider key or fully on-device. The 3rd request is refused before any network call is made.
 *
 * The count is mirrored across localStorage, sessionStorage and IndexedDB and bound to a coarse browser fingerprint,
 * so clearing one store does not reset it. This is a client-side courtesy limit, not a security boundary: a
 * determined visitor can always wipe all site data. The cloud routes enforce their own server-side limits.
 */

export const WEB_LIMIT = 2;
const LS_KEY = "apex.demo.quota.v2";
const DB_NAME = "apex-demo-guard";

interface Rec {
  fp: string;
  used: number;
}
export interface Quota {
  /** True when the guard applies to this visitor (public web, no owner key). */
  limited: boolean;
  used: number;
  left: number;
  allowed: boolean;
}

export class QuotaExceededError extends Error {
  constructor() {
    super("Web demo limit reached. Download the Android app or enter an Apex API key to continue.");
    this.name = "QuotaExceededError";
  }
}

/* ───────── modal state ───────── */
let modalOpen = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const openQuotaModal = () => {
  modalOpen = true;
  emit();
};
export const closeQuotaModal = () => {
  modalOpen = false;
  emit();
};
export function useQuotaModal(): boolean {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => modalOpen,
    () => false,
  );
}

/* ───────── fingerprint ───────── */
async function sha(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
let fpCache: Promise<string> | null = null;
function fingerprint(): Promise<string> {
  fpCache ??= (async () => {
    let canvas = "";
    try {
      const c = document.createElement("canvas");
      const g = c.getContext("2d");
      if (g) {
        g.textBaseline = "top";
        g.font = "14px Arial";
        g.fillText("apex-llm \u2318", 2, 2);
        canvas = c.toDataURL().slice(-64);
      }
    } catch {
      /* canvas blocked */
    }
    const n = navigator;
    const parts = [n.userAgent, n.language, n.hardwareConcurrency, screen.width, screen.height, screen.colorDepth, Intl.DateTimeFormat().resolvedOptions().timeZone, canvas];
    return sha(parts.join("|"));
  })();
  return fpCache;
}

/* ───────── persistence (3 stores, highest count wins) ───────── */
const parse = (raw: string | null): Rec | null => {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as Rec;
    return typeof r.used === "number" && typeof r.fp === "string" ? r : null;
  } catch {
    return null;
  }
};
function idb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("q");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
async function idbGet(): Promise<Rec | null> {
  const db = await idb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const r = db.transaction("q").objectStore("q").get(LS_KEY);
      r.onsuccess = () => resolve(parse(typeof r.result === "string" ? r.result : null));
      r.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
async function idbSet(rec: Rec): Promise<void> {
  const db = await idb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("q", "readwrite");
      tx.objectStore("q").put(JSON.stringify(rec), LS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
const safe = <T>(f: () => T): T | null => {
  try {
    return f();
  } catch {
    return null;
  }
};

async function readUsed(fp: string): Promise<number> {
  const found = [safe(() => parse(localStorage.getItem(LS_KEY))), safe(() => parse(sessionStorage.getItem(LS_KEY))), await idbGet()];
  // A record carrying a different fingerprint was copied from another browser profile: ignore it.
  return Math.max(0, ...found.filter((r): r is Rec => !!r && r.fp === fp).map((r) => r.used));
}
async function writeUsed(fp: string, used: number): Promise<void> {
  const rec: Rec = { fp, used };
  const raw = JSON.stringify(rec);
  safe(() => localStorage.setItem(LS_KEY, raw));
  safe(() => sessionStorage.setItem(LS_KEY, raw));
  await idbSet(rec);
}

/* ───────── public API ───────── */
/** The guard applies on the public web only: never in the Android app, never with an unlocked Apex API key. */
export const webQuotaApplies = (): boolean => typeof window !== "undefined" && !isNative() && !isUnlocked(getAccess());

let chain: Promise<unknown> = Promise.resolve();
const serial = <T>(f: () => Promise<T>): Promise<T> => {
  const run = chain.then(f, f);
  chain = run.catch(() => undefined);
  return run;
};

/** Current standing without spending a request. */
export async function peekWebQuota(): Promise<Quota> {
  if (!webQuotaApplies()) return { limited: false, used: 0, left: Infinity, allowed: true };
  const used = await readUsed(await fingerprint());
  return { limited: true, used, left: Math.max(0, WEB_LIMIT - used), allowed: used < WEB_LIMIT };
}

/**
 * Spend one request. Resolves `allowed: false` (and opens the upgrade modal) once WEB_LIMIT is used up, before the
 * caller makes any network request.
 */
export function consumeWebQuota(): Promise<Quota> {
  return serial(async () => {
    if (!webQuotaApplies()) return { limited: false, used: 0, left: Infinity, allowed: true };
    const fp = await fingerprint();
    const used = await readUsed(fp);
    if (used >= WEB_LIMIT) {
      openQuotaModal();
      return { limited: true, used, left: 0, allowed: false };
    }
    await writeUsed(fp, used + 1);
    return { limited: true, used: used + 1, left: WEB_LIMIT - used - 1, allowed: true };
  });
}

/** Throws QuotaExceededError (and opens the modal) when the visitor is out of requests. Does not spend one. */
export async function assertWebQuota(): Promise<void> {
  const q = await peekWebQuota();
  if (!q.allowed) {
    openQuotaModal();
    throw new QuotaExceededError();
  }
}
