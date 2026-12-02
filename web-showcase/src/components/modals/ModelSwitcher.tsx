"use client";

import { useEffect, useMemo, useState } from "react";
import { API_FLAGSHIPS, FLASH_MODELS, FREE_MODELS, LOCAL_FLASH_IDS, resolveTarget, type Cap } from "@/data/free-models";
import { FAMILY_LABEL, tailOf, type Family } from "@/data/frontier";
import { CIcon } from "@/components/calm/icons";
import { syncMesh, useMesh, type MeshModel } from "@/services/apexCloudMesh";
import { CATALOG, type CatalogModel } from "@/lib/models";
import { shortModelName } from "@/lib/engine";
import type { Choice } from "@/lib/store";
import { BYOK_MODELS, CUSTOM_KEY, VENDORS, byokById, getCustomEndpoint, normalizeBaseUrl, routeFor, saveCustomEndpoint, saveVendorKey, useByokKeys, type ByokModel, type Vendor } from "@/services/byok";

export type SwitcherTab = "free" | "flash" | "api" | "local" | "all" | "custom";
type Tab = SwitcherTab;
/** One flat, scrollable tab strip: Auto & Featured, Flash (Instant), Flagship & Reasoning, On-Device Local, All Models. */
const TABS: { id: Exclude<Tab, "custom">; label: string; full: string }[] = [
  { id: "free", label: "Auto & Featured", full: "Auto and Featured models" },
  { id: "flash", label: "Flash (Instant)", full: "Flash: instant, low-latency models" },
  { id: "api", label: "Flagship & Reasoning", full: "Flagship and Reasoning models" },
  { id: "local", label: "On-Device Local", full: "On-Device Local models" },
  { id: "all", label: "All Models", full: "All models" },
];

const dim = "text-[rgb(var(--ink-rgb)/var(--ink-3-a))]";
const tagCls = "inline-flex h-[22px] shrink-0 items-center rounded-full bg-[var(--surface-2)] px-2 text-[11px] font-medium";
const pillCls = "tnum inline-flex h-[22px] shrink-0 items-center rounded-full px-2 text-[11px] font-medium bg-[var(--surface-2)]";

const ms = (n?: number) => (n ? (n >= 1000 ? `${(n / 1000).toFixed(1)}s` : `${n}ms`) : "");
const size = (gb: number) => (gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.round(gb * 1000)} MB`);
const capOfMesh = (m: MeshModel): Cap | undefined => (m.reasoning ? "Reasoning" : m.vision ? "Vision" : m.group === "Coding" || /code|coder/i.test(m.api) ? "Code" : m.ms && m.ms < 1500 ? "Fast" : undefined);
const MONO: Partial<Record<Family, string>> = { anthropic: "A", openai: "O", google: "G", xai: "X", "deepseek-qwen": "D", "llama-mistral": "L", uncensored: "U" };

/** Single-line row: icon, title, one capability tag, right-aligned latency or size pill. Nothing wraps, nothing overlaps. */
function Row({ icon, title, tag, pill, active, onClick, muted, testid }: { icon: string; title: string; tag?: string; pill?: string; active?: boolean; onClick?: () => void; muted?: boolean; testid?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-pressed={active} data-testid={testid ?? "switcher-row"} className="flex h-[52px] w-full items-center gap-2.5 rounded-2xl px-2.5 text-left transition-colors hover:bg-[var(--surface-2)] disabled:cursor-default disabled:hover:bg-transparent" style={{ ...(active ? { background: "var(--halo-a)" } : undefined), opacity: muted ? 0.5 : 1 }}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[var(--surface-2)] text-[13px] font-semibold" style={active ? { background: "var(--surface)", color: "var(--halo-ink)" } : undefined} aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[14px]">{title}</span>
      {tag && <span className={tagCls}>{tag}</span>}
      {pill && <span className={pillCls}>{pill}</span>}
      {active && <CIcon name="check" size={15} className="shrink-0 text-[var(--halo-ink)]" />}
    </button>
  );
}
const Head = ({ children, n }: { children: string; n?: number }) => (
  <p className={`flex items-center justify-between px-2.5 pb-1 pt-3 text-[11px] font-medium uppercase tracking-[0.06em] ${dim}`}><span>{children}</span>{n !== undefined && <span className="tnum">{n}</span>}</p>
);

const RECOMMENDED = ["qwen3-06b", "qwen3-17b", "qwen3-4b", "gemma3-1b", "gemma3-4b", "lfm2-12b", "r1-1.5b", "phi4-mini", "llama32-1b", "llama32-3b"];
const PILLS: { id: string; label: string; test: (m: MeshModel) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "anthropic", label: "Anthropic", test: (m) => m.family === "anthropic" },
  { id: "openai", label: "OpenAI", test: (m) => m.family === "openai" },
  { id: "google", label: "Google", test: (m) => m.family === "google" },
  { id: "xai", label: "Grok", test: (m) => m.family === "xai" },
  { id: "deepseek", label: "DeepSeek", test: (m) => /deepseek/.test(tailOf(m.api)) },
  { id: "qwen", label: "Qwen", test: (m) => /qwen|qwq/.test(tailOf(m.api)) },
  { id: "llama", label: "Llama", test: (m) => /llama/.test(tailOf(m.api)) },
  { id: "uncensored", label: "Uncensored", test: (m) => m.uncensored },
];

/** Inline key form: the key stays in this browser and is only ever sent to the provider it belongs to. */
function KeyPanel({ model, onDone, onCancel }: { model: ByokModel; onDone: () => void; onCancel: () => void }) {
  const options = model.routes.map((r) => r.vendor);
  const [vendor, setVendor] = useState<Vendor>(options[0]);
  const [value, setValue] = useState("");
  const info = VENDORS[vendor];
  return (
    <div data-testid="byok-panel" className="mx-1 my-1 rounded-2xl bg-[var(--surface-2)] p-3">
      <p className="text-[13px] font-medium">Use {model.label} with your own key</p>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Key provider">
        {options.map((v) => (
          <button key={v} type="button" aria-pressed={vendor === v} onClick={() => setVendor(v)} className="h-8 rounded-full px-3 text-[12px] font-medium" style={vendor === v ? { background: "var(--ink-solid)", color: "var(--canvas)" } : { background: "var(--surface-2)" }}>{VENDORS[v].label}</button>
        ))}
      </div>
      <input data-testid="byok-input" type="password" autoComplete="off" spellCheck={false} value={value} onChange={(e) => setValue(e.target.value)} placeholder={info.placeholder} aria-label={`${info.label} API key`} className="calm-field !mt-2 !rounded-full !font-mono" />
      <p className={`mt-2 text-[11.5px] leading-snug ${dim}`}>Stored on this device only and sent only to {info.host}. <a className="underline" href={info.keyUrl} target="_blank" rel="noopener noreferrer">Get a key</a></p>
      <div className="mt-2 flex gap-2">
        <button type="button" className="calm-btn" onClick={onCancel}>Cancel</button>
        <button type="button" data-primary="true" data-testid="byok-save" disabled={value.trim().length < 8} className="calm-btn flex-1" onClick={() => { saveVendorKey(vendor, value); onDone(); }}>Save and use</button>
      </div>
    </div>
  );
}


/** Bring-your-own OpenAI-compatible endpoint: base URL + model id + key. Stored on this device only. */
function CustomPane({ active, onUse }: { active: boolean; onUse: () => void }) {
  const cur = getCustomEndpoint();
  const [label, setLabel] = useState(cur?.label ?? "");
  const [baseUrl, setBaseUrl] = useState(cur?.baseUrl ?? "");
  const [modelId, setModelId] = useState(cur?.modelId ?? "");
  const [apiKey, setApiKey] = useState("");
  const [err, setErr] = useState("");
  const save = () => {
    if (!normalizeBaseUrl(baseUrl)) return setErr("Enter a valid https:// base URL (http:// is allowed for localhost and LAN only).");
    if (!modelId.trim()) return setErr("Enter the model id the server expects.");
    setErr("");
    saveCustomEndpoint({ baseUrl: baseUrl.trim(), modelId: modelId.trim(), label: label.trim() }, apiKey.trim() ? apiKey : undefined);
    setApiKey("");
    onUse();
  };
  return (
    <div data-testid="pane-custom" className="px-1 pt-2">
      <Head>OpenAI-compatible endpoint</Head>
      <div className="grid gap-2 px-1">
        <input data-testid="custom-label" className="calm-field !rounded-full" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Display name (optional)" aria-label="Display name" autoComplete="off" />
        <input data-testid="custom-url" className="calm-field !rounded-full !font-mono" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" aria-label="Base URL" inputMode="url" autoCapitalize="none" spellCheck={false} autoComplete="off" />
        <input data-testid="custom-model" className="calm-field !rounded-full !font-mono" value={modelId} onChange={(e) => setModelId(e.target.value)} placeholder="Model id, e.g. llama-3.3-70b" aria-label="Model id" autoCapitalize="none" spellCheck={false} autoComplete="off" />
        <input data-testid="custom-key" className="calm-field !rounded-full !font-mono" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={cur ? "API key (blank = keep)" : "API key (optional)"} aria-label="API key" autoComplete="off" spellCheck={false} />
      </div>
      {err && <p role="alert" className="px-2.5 pt-2 text-[12px] text-[var(--danger,#c0392b)]">{err}</p>}
      <p className={`px-2.5 pt-2 text-[11.5px] leading-snug ${dim}`}>Works with any server that speaks the OpenAI Chat Completions API. The key stays on this device and is sent only to the URL above.</p>
      <div className="mt-2 flex gap-2 px-1">
        {cur && <button type="button" className="calm-btn" data-testid="custom-remove" onClick={() => { saveCustomEndpoint(null, ""); setLabel(""); setBaseUrl(""); setModelId(""); }}>Remove</button>}
        <button type="button" data-primary="true" data-testid="custom-save" className="calm-btn flex-1" onClick={save}>{active ? "Update" : "Save and use"}</button>
      </div>
    </div>
  );
}

const flashByok = BYOK_MODELS.filter((m) => m.flash);
/** True when the current engine is one of the Flash models, so the sheet opens on that tab. */
function isFlashChoice(c: Choice): boolean {
  if (c.kind === "byok") return !!byokById(c.id)?.flash;
  if (c.kind === "local") return (LOCAL_FLASH_IDS as readonly string[]).includes(c.id);
  return false;
}

/**
 * Model Switcher Sheet. Five tabs: Auto & Featured, Flash (Instant), Flagship & Reasoning, On-Device Local and All Models.
 * A custom OpenAI-compatible endpoint lives behind a row in Auto & Featured.
 */
export function ModelSwitcher({ choice, onPick, installed, loadedId, loading, unlocked, onKey, onHub, initialTab }: { choice: Choice; onPick: (c: Choice) => void; installed: CatalogModel[]; loadedId?: string; loading: string | null; unlocked: boolean; onKey: () => void; onHub: (t: "trending" | "uncensored" | "search") => void; initialTab?: Tab }) {
  const mesh = useMesh();
  useByokKeys();
  const [keyFor, setKeyFor] = useState<ByokModel | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab ?? (choice.kind === "local" ? "local" : choice.kind === "byok" && choice.id === CUSTOM_KEY ? "custom" : isFlashChoice(choice) ? "flash" : choice.kind === "apex" || choice.kind === "byok" ? "api" : "free"));
  const [q, setQ] = useState("");
  const [pill, setPill] = useState("all");
  const [limit, setLimit] = useState(40);
  useEffect(() => {
    if (!mesh.synced && !mesh.syncing) void syncMesh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const models = useMemo(() => mesh.models.filter((m) => !m.nativeOnly && !m.disabled), [mesh.models]);
  const isApex = (id: string) => choice.kind === "apex" && choice.id === id;
  const meshRow = (m: MeshModel, title?: string, cap?: Cap) => <Row key={m.id} icon={MONO[m.family] ?? (m.label[0] ?? "M").toUpperCase()} title={title ?? m.label} tag={cap ?? capOfMesh(m)} pill={m.verified ? ms(m.ms) : "untested"} active={isApex(m.id)} onClick={() => onPick({ kind: "apex", id: m.id })} />;

  const free = useMemo(() => FREE_MODELS.map((t) => ({ t, ...resolveTarget(models, t) })).filter((r) => r.model && r.live), [models]);
  const api = useMemo(() => API_FLAGSHIPS.map((t) => ({ t, ...resolveTarget(models, t) })), [models]);
  const needle = q.trim().toLowerCase();
  const def = PILLS.find((p) => p.id === pill) ?? PILLS[0];
  const all = useMemo(() => models.filter((m) => def.test(m) && (!needle || `${m.label} ${m.api} ${FAMILY_LABEL[m.family]}`.toLowerCase().includes(needle))).sort((a, b) => Number(!!b.verified) - Number(!!a.verified) || (a.ms ?? 1e9) - (b.ms ?? 1e9)), [models, def, needle]);
  const rec = RECOMMENDED.map((id) => ({ id })).filter((r) => !installed.some((m) => m.id === r.id));
  const autoRow = (label: string, test: string) => <Row testid={test} icon="A" title={label} tag="Fast" pill="<0.5ms" active={choice.kind === "auto"} onClick={() => onPick({ kind: "auto", id: "auto" })} />;

  const flashAll = useMemo(() => FLASH_MODELS.map((t) => ({ t, ...resolveTarget(models, t) })), [models]);
  const flashCloud = useMemo(() => flashAll.filter((r) => r.model && r.live), [flashAll]);
  /** Mesh models an admin moved into the Flash category that are not already covered by a named target. */
  const flashExtra = useMemo(() => {
    const shown = new Set(flashCloud.map((r) => r.model!.id));
    return models.filter((m) => m.group === "Flash" && !shown.has(m.id) && (!!m.verified || !m.imported)).slice(0, 12);
  }, [models, flashCloud]);
  const flashLocal = LOCAL_FLASH_IDS.map((id) => CATALOG.find((m) => m.id === id)).filter((m): m is CatalogModel => !!m);
  /** `<300ms` only when the live probe really measured it; otherwise the honest number, always tagged Instant. */
  const flashRow = (m: MeshModel, title: string, k: string) => <Row key={k} testid="flash-row" icon={MONO[m.family] ?? (m.label[0] ?? "M").toUpperCase()} title={title} tag="Instant" pill={m.ms && m.ms < 300 ? "<300ms" : m.verified ? ms(m.ms) : "untested"} active={isApex(m.id)} onClick={() => onPick({ kind: "apex", id: m.id })} />;
  const pickByok = (m: ByokModel) => (routeFor(m) ? onPick({ kind: "byok", id: m.key }) : setKeyFor(m));
  const byokRow = (m: ByokModel) => {
    const ready = !!routeFor(m);
    return <Row key={m.key} testid={`flagship-${m.key}`} icon={MONO[m.family] ?? m.label[0]} title={m.label} tag={m.cap} pill={ready ? "Direct" : "add key"} active={choice.kind === "byok" && choice.id === m.key} onClick={() => pickByok(m)} />;
  };
  const pinned = BYOK_MODELS.filter((m) => m.pinned);
  const flagshipsBlock = (
    <div data-testid="flagships-top">
      <Head>Flagships</Head>
      {pinned.map(byokRow)}
      {keyFor && <KeyPanel model={keyFor} onCancel={() => setKeyFor(null)} onDone={() => { const k = keyFor; setKeyFor(null); if (byokById(k.key)) onPick({ kind: "byok", id: k.key }); }} />}
    </div>
  );

  return (
    <div data-testid="model-switcher" className="min-w-0">
      <div className="flex gap-1.5 overflow-x-auto pb-1 scroll-quiet" role="tablist" aria-label="Model category">
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} aria-label={t.full} data-testid={`tab-${t.id}`} onClick={() => setTab(t.id)} className="h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-medium active:scale-[0.97]" style={{ transition: "background .3s cubic-bezier(0.23,1,0.32,1), color .3s", background: on ? "var(--ink-solid)" : "var(--surface-2)", color: on ? "var(--canvas)" : "rgb(var(--ink-rgb)/var(--ink-2-a))" }}>
              {t.id === "all" ? `All Models (${models.length})` : t.id === "flash" ? <span className="inline-flex items-center gap-1.5"><CIcon name="bolt" size={13} />{t.label}</span> : t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-1 max-h-[min(58vh,520px)] overflow-y-auto scroll-quiet pr-0.5">
        {tab === "free" && (
          <div data-testid="pane-free">
            <Head>Smart router</Head>
            {autoRow("Apex Auto Free", "auto-free")}
            {flagshipsBlock}
            <Head n={free.length}>Free Cloud Models (Instant)</Head>
            {free.map((r) => meshRow(r.model!, r.t.label, r.t.cap))}
            <p className={`px-2.5 pt-2 text-[12px] leading-snug ${dim}`}>No key, no download. Each model is tested live before it is listed.</p>
            <Head>Bring your own</Head>
            <Row testid="open-custom" icon="+" title="OpenAI-compatible endpoint" tag="Custom" pill={getCustomEndpoint() ? "saved" : "add"} onClick={() => setTab("custom")} />
          </div>
        )}

        {tab === "flash" && (
          <div data-testid="pane-flash">
            <p className={`px-2.5 pb-1 pt-2 text-[12px] leading-snug ${dim}`}>Low-latency models for quick answers. Times shown are measured live from this device. Switch to Flagship for deep reasoning.</p>
            <Head n={flashCloud.length}>Instant cloud · no key</Head>
            {flashCloud.map((r) => flashRow(r.model!, r.t.label, r.t.key))}
            {flashExtra.map((m) => flashRow(m, m.label, m.id))}
            {flashCloud.length + flashExtra.length === 0 && <p className={`px-2.5 py-2 text-[13px] ${dim}`}>No keyless Flash route answered the live probe just now. Direct and on-device options are below.</p>}
            <Head n={flashByok.length}>Direct · your key</Head>
            {flashByok.map((m) => {
              const ready = !!routeFor(m);
              return <Row key={m.key} testid={`flash-${m.key}`} icon={MONO[m.family] ?? m.label[0]} title={m.label} tag="Instant" pill={ready ? "Direct" : "add key"} active={choice.kind === "byok" && choice.id === m.key} onClick={() => pickByok(m)} />;
            })}
            {keyFor && <KeyPanel model={keyFor} onCancel={() => setKeyFor(null)} onDone={() => { const k = keyFor; setKeyFor(null); if (byokById(k.key)) onPick({ kind: "byok", id: k.key }); }} />}
            <Head n={flashLocal.length}>On-device · offline</Head>
            {flashLocal.map((m) => {
              const have = installed.some((i) => i.id === m.id);
              return <Row key={m.id} testid={`flash-local-${m.id}`} icon={(m.family[0] ?? "L").toUpperCase()} title={`${shortModelName(m)} · Local Flash`} tag="Instant" pill={have ? (loading === m.id ? "loading" : "ready") : `get · ${size(m.sizeGB)}`} active={choice.kind === "local" && choice.id === m.id} onClick={() => (have ? onPick({ kind: "local", id: m.id }) : onHub("trending"))} />;
            })}
          </div>
        )}

        {tab === "api" && (
          <div data-testid="pane-api">
            {!unlocked && (
              <button type="button" onClick={onKey} data-testid="apex-locked-card" className="mt-2 flex h-[52px] w-full items-center gap-2.5 rounded-2xl bg-[var(--surface-2)] px-3 text-left">
                <CIcon name="key" size={16} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">Connect an Apex API key</span>
                <span className={`shrink-0 text-[11.5px] ${dim}`}>Unlock vault</span>
              </button>
            )}
            <Head>Smart router</Head>
            {autoRow("Apex Auto Pro", "auto-pro")}
            {flagshipsBlock}
            <Head n={BYOK_MODELS.filter((m) => !m.pinned && !m.flash).length}>More direct flagships</Head>
            {BYOK_MODELS.filter((m) => !m.pinned && !m.flash).map(byokRow)}
            <Head n={api.filter((r) => r.live).length}>Flagships</Head>
            {api.filter((r) => r.live).map((r) => meshRow(r.model!, r.t.label, r.t.cap))}
            {api.some((r) => !r.live) && (
              <>
                <Head n={api.filter((r) => !r.live).length}>No live route right now</Head>
                {api.filter((r) => !r.live).map((r) => <Row key={r.t.key} testid="switcher-offline" icon={(r.t.label[0] ?? "M").toUpperCase()} title={r.t.label} pill="offline" muted />)}
              </>
            )}
          </div>
        )}

        {tab === "custom" && <button type="button" data-testid="custom-back" onClick={() => setTab("free")} className="mt-2 inline-flex h-8 items-center gap-1 rounded-full bg-[var(--surface-2)] px-3 text-[12.5px] font-medium"><CIcon name="back" size={13} /> Auto &amp; Featured</button>}
        {tab === "custom" && <CustomPane active={choice.kind === "byok" && choice.id === CUSTOM_KEY} onUse={() => onPick({ kind: "byok", id: CUSTOM_KEY })} />}

        {tab === "local" && (
          <div data-testid="pane-local">
            <Head n={installed.length}>Ready on this phone</Head>
            {installed.length === 0 && <p className={`px-2.5 py-2 text-[13px] ${dim}`}>No on-device models yet. Get one below, it runs fully offline.</p>}
            {installed.map((m) => (
              <Row key={m.id} icon={(m.family[0] ?? "L").toUpperCase()} title={shortModelName(m)} tag={m.reasoning ? "Reasoning" : "Fast"} pill={loading === m.id ? "loading" : size(m.sizeGB)} active={choice.kind === "local" && choice.id === m.id} onClick={() => onPick({ kind: "local", id: m.id })} />
            ))}
            {rec.length > 0 && <Head>Get more</Head>}
            {rec.map((r) => (
              <Row key={r.id} icon="+" title={(() => { const c = (installedCatalog(r.id)); return c ? shortModelName(c) : r.id; })()} tag={installedCatalog(r.id)?.reasoning ? "Reasoning" : "Fast"} pill={(() => { const c = installedCatalog(r.id); return c ? size(c.sizeGB) : ""; })()} onClick={() => onHub(r.id === "dolphin3-1b" ? "uncensored" : "trending")} />
            ))}
          </div>
        )}

        {tab === "all" && (
          <div data-testid="pane-all">
            <label className="relative mt-2 block">
              <CIcon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input className="calm-field !pl-9" value={q} onChange={(e) => { setQ(e.target.value); setLimit(40); }} placeholder="Search every model" aria-label="Search models" data-testid="switcher-search" autoCapitalize="none" spellCheck={false} />
            </label>
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 scroll-quiet" role="tablist" aria-label="Provider">
              {PILLS.map((p) => (
                <button key={p.id} type="button" role="tab" aria-selected={pill === p.id} onClick={() => { setPill(p.id); setLimit(40); }} className="h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-[12.5px] font-medium" style={pill === p.id ? { background: "var(--halo-a)", color: "var(--halo-ink)" } : { background: "var(--surface-2)" }}>{p.label}</button>
              ))}
            </div>
            <Head n={all.length}>Models</Head>
            {all.slice(0, limit).map((m) => meshRow(m))}
            {all.length === 0 && <p className={`px-2.5 py-3 text-[13px] ${dim}`}>No model matches that search.</p>}
            {all.length > limit && <button type="button" className="calm-btn mt-2 w-full" onClick={() => setLimit((l) => l + 60)}>Show more ({all.length - limit})</button>}
          </div>
        )}
      </div>
      {loadedId && tab === "local" && <p className={`px-2.5 pt-2 text-[11.5px] ${dim}`}>One model stays in memory at a time.</p>}
    </div>
  );
}

const installedCatalog = (id: string) => CATALOG.find((c) => c.id === id);
