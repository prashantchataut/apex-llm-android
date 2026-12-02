"use client";

import { useSyncExternalStore } from "react";
import type { ChatTurn, GenOpts, GenStats } from "@/lib/engine";

/**
 * Direct flagship models, billed to the user's own provider account (bring-your-own-key).
 *
 * Every request goes straight from this device to the vendor's documented public API with the key the user typed in.
 * Keys are stored in this browser's localStorage only and are never sent anywhere else. Two wire formats are used:
 *   - Anthropic Messages API (`/v1/messages`, SSE `content_block_delta`), for Claude Opus / Sonnet,
 *   - OpenAI-compatible Chat Completions (SSE `choices[].delta`), for OpenAI, Google, xAI, DeepSeek and OpenRouter.
 */

export type Vendor = "anthropic" | "openai" | "google" | "xai" | "deepseek" | "openrouter" | "custom";
type Wire = "anthropic" | "openai";

interface VendorInfo {
  label: string;
  wire: Wire;
  endpoint: string;
  keyUrl: string;
  host: string;
  placeholder: string;
}

export const VENDORS: Record<Vendor, VendorInfo> = {
  anthropic: { label: "Anthropic", wire: "anthropic", endpoint: "https://api.anthropic.com/v1/messages", keyUrl: "https://console.anthropic.com/settings/keys", host: "api.anthropic.com", placeholder: "sk-ant-..." },
  openai: { label: "OpenAI", wire: "openai", endpoint: "https://api.openai.com/v1/chat/completions", keyUrl: "https://platform.openai.com/api-keys", host: "api.openai.com", placeholder: "sk-..." },
  google: { label: "Google AI Studio", wire: "openai", endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", keyUrl: "https://aistudio.google.com/apikey", host: "generativelanguage.googleapis.com", placeholder: "AIza..." },
  xai: { label: "xAI", wire: "openai", endpoint: "https://api.x.ai/v1/chat/completions", keyUrl: "https://console.x.ai", host: "api.x.ai", placeholder: "xai-..." },
  deepseek: { label: "DeepSeek", wire: "openai", endpoint: "https://api.deepseek.com/chat/completions", keyUrl: "https://platform.deepseek.com/api_keys", host: "api.deepseek.com", placeholder: "sk-..." },
  openrouter: { label: "OpenRouter", wire: "openai", endpoint: "https://openrouter.ai/api/v1/chat/completions", keyUrl: "https://openrouter.ai/keys", host: "openrouter.ai", placeholder: "sk-or-..." },
  // Any OpenAI-compatible server (LM Studio, Ollama, vLLM, Groq, Together...). The endpoint comes from the user's config.
  custom: { label: "Custom endpoint", wire: "openai", endpoint: "", keyUrl: "", host: "your endpoint", placeholder: "API key (optional for local servers)" },
};

export type ByokCap = "Reasoning" | "Code" | "Fast" | "Vision";
export interface ByokRoute {
  vendor: Vendor;
  api: string;
}
export interface ByokModel {
  key: string;
  label: string;
  cap?: ByokCap;
  family: "anthropic" | "openai" | "google" | "xai" | "deepseek-qwen" | "llama-mistral";
  /** Preferred direct route first, OpenRouter as the one-key alternative. */
  routes: ByokRoute[];
  /** Shown at the very top of the model picker. */
  pinned?: boolean;
  /** Ultra-low-latency tier: listed under the Flash tab. */
  flash?: boolean;
}

const A = (api: string, or: string): ByokRoute[] => [{ vendor: "anthropic", api }, { vendor: "openrouter", api: or }];
export const BYOK_MODELS: ByokModel[] = [
  { key: "claude-4-opus", label: "Claude 4 Opus", cap: "Reasoning", family: "anthropic", pinned: true, routes: A("claude-opus-4-20250514", "anthropic/claude-opus-4") },
  { key: "claude-3-opus", label: "Claude 3 Opus", cap: "Reasoning", family: "anthropic", pinned: true, routes: A("claude-3-opus-20240229", "anthropic/claude-3-opus") },
  { key: "claude-4-sonnet", label: "Claude 4 Sonnet", cap: "Code", family: "anthropic", pinned: true, routes: A("claude-sonnet-4-20250514", "anthropic/claude-sonnet-4") },
  { key: "claude-3-7-sonnet", label: "Claude 3.7 Sonnet", cap: "Code", family: "anthropic", routes: A("claude-3-7-sonnet-20250219", "anthropic/claude-3.7-sonnet") },
  { key: "gpt-4-5", label: "GPT-4.5", cap: "Fast", family: "openai", routes: [{ vendor: "openai", api: "gpt-4.5-preview" }, { vendor: "openrouter", api: "openai/gpt-4.5-preview" }] },
  { key: "gpt-4-1", label: "GPT-4.1", cap: "Fast", family: "openai", routes: [{ vendor: "openai", api: "gpt-4.1" }, { vendor: "openrouter", api: "openai/gpt-4.1" }] },
  { key: "o3", label: "OpenAI o3", cap: "Reasoning", family: "openai", routes: [{ vendor: "openai", api: "o3" }, { vendor: "openrouter", api: "openai/o3" }] },
  { key: "o4-mini", label: "o4-mini", cap: "Reasoning", family: "openai", routes: [{ vendor: "openai", api: "o4-mini" }, { vendor: "openrouter", api: "openai/o4-mini" }] },
  { key: "gemini-2-5-pro", label: "Gemini 2.5 Pro", cap: "Reasoning", family: "google", routes: [{ vendor: "google", api: "gemini-2.5-pro" }, { vendor: "openrouter", api: "google/gemini-2.5-pro" }] },
  { key: "grok-3", label: "Grok 3", cap: "Fast", family: "xai", routes: [{ vendor: "xai", api: "grok-3" }, { vendor: "openrouter", api: "x-ai/grok-3" }] },
  { key: "deepseek-r1", label: "DeepSeek R1 671B", cap: "Reasoning", family: "deepseek-qwen", routes: [{ vendor: "deepseek", api: "deepseek-reasoner" }, { vendor: "openrouter", api: "deepseek/deepseek-r1" }] },
  { key: "qwen3-235b", label: "Qwen 3 235B", cap: "Reasoning", family: "deepseek-qwen", routes: [{ vendor: "openrouter", api: "qwen/qwen3-235b-a22b" }] },
  { key: "llama-4-maverick", label: "Llama 4 Maverick", cap: "Fast", family: "llama-mistral", routes: [{ vendor: "openrouter", api: "meta-llama/llama-4-maverick" }] },
  { key: "gemini-2-5-flash", label: "Gemini 2.5 Flash", cap: "Fast", family: "google", flash: true, routes: [{ vendor: "google", api: "gemini-2.5-flash" }, { vendor: "openrouter", api: "google/gemini-2.5-flash" }] },
  { key: "gpt-4-1-mini", label: "GPT-4.1 Mini", cap: "Fast", family: "openai", flash: true, routes: [{ vendor: "openai", api: "gpt-4.1-mini" }, { vendor: "openrouter", api: "openai/gpt-4.1-mini" }] },
  { key: "gpt-4-1-nano", label: "GPT-4.1 Nano", cap: "Fast", family: "openai", flash: true, routes: [{ vendor: "openai", api: "gpt-4.1-nano" }, { vendor: "openrouter", api: "openai/gpt-4.1-nano" }] },
  { key: "claude-3-5-haiku", label: "Claude 3.5 Haiku", cap: "Fast", family: "anthropic", flash: true, routes: A("claude-3-5-haiku-20241022", "anthropic/claude-3.5-haiku") },
  { key: "llama-4-scout", label: "Llama 4 Scout", cap: "Fast", family: "llama-mistral", flash: true, routes: [{ vendor: "openrouter", api: "meta-llama/llama-4-scout" }] },
  { key: "qwen3-flash", label: "Qwen 3 Flash", cap: "Fast", family: "deepseek-qwen", flash: true, routes: [{ vendor: "openrouter", api: "qwen/qwen-turbo" }] },
  { key: "deepseek-v3-fast", label: "DeepSeek V3 Fast", cap: "Fast", family: "deepseek-qwen", flash: true, routes: [{ vendor: "deepseek", api: "deepseek-chat" }, { vendor: "openrouter", api: "deepseek/deepseek-chat" }] },
];
export const CUSTOM_KEY = "custom";

/* ───────── custom OpenAI-compatible endpoint (base URL + model id + key, this device only) ───────── */
export interface CustomEndpoint {
  baseUrl: string;
  modelId: string;
  label: string;
}
const CUSTOM_LS = "apex.byok.custom.v1";
let custom: CustomEndpoint | null = null;
if (typeof window !== "undefined") {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_LS) ?? "null") as CustomEndpoint | null;
    if (raw && typeof raw.baseUrl === "string" && typeof raw.modelId === "string") custom = raw;
  } catch {
    custom = null;
  }
}
/** Accepts `https://host/v1`, `https://host/v1/` or a full `.../chat/completions` URL. Plain http only for localhost / LAN hosts. */
export function normalizeBaseUrl(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    return null;
  }
  const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|.*\.local$)/.test(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) return null;
  const path = u.pathname.replace(/\/+$/, "");
  return `${u.origin}${/\/chat\/completions$/.test(path) ? path : `${path}/chat/completions`}`;
}
export const getCustomEndpoint = (): CustomEndpoint | null => custom;
export function saveCustomEndpoint(cfg: CustomEndpoint | null, apiKey?: string) {
  custom = cfg;
  try {
    if (cfg) localStorage.setItem(CUSTOM_LS, JSON.stringify(cfg));
    else localStorage.removeItem(CUSTOM_LS);
  } catch {
    /* storage blocked */
  }
  if (apiKey !== undefined) saveVendorKey("custom", apiKey);
  else bump();
}
const customModel = (): ByokModel | undefined => (custom ? { key: CUSTOM_KEY, label: custom.label || custom.modelId, family: "openai", routes: [{ vendor: "custom", api: custom.modelId }] } : undefined);
export const byokById = (key: string) => (key === CUSTOM_KEY ? customModel() : BYOK_MODELS.find((m) => m.key === key));

/* ───────── key store (this device only) ───────── */
const KEYS = "apex.byok.v1";
type KeyMap = Partial<Record<Vendor, string>>;
let keys: KeyMap = {};
const subs = new Set<() => void>();
let version = 0;
if (typeof window !== "undefined") {
  try {
    keys = JSON.parse(localStorage.getItem(KEYS) ?? "{}") as KeyMap;
  } catch {
    keys = {};
  }
}
const bump = () => {
  version += 1;
  subs.forEach((f) => f());
};
export function saveVendorKey(v: Vendor, key: string) {
  const next = { ...keys };
  const k = key.trim();
  if (k) next[v] = k;
  else delete next[v];
  keys = next;
  try {
    localStorage.setItem(KEYS, JSON.stringify(keys));
  } catch {
    /* storage blocked */
  }
  bump();
}
export const hasVendorKey = (v: Vendor) => !!keys[v];
/** The first route of this model for which the user has a key. */
export const routeFor = (m: ByokModel): ByokRoute | null => m.routes.find((r) => (r.vendor === "custom" ? !!custom : !!keys[r.vendor])) ?? null;
export function useByokKeys(): number {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => version,
    () => 0,
  );
}

/* ───────── streaming ───────── */
export interface ByokStats extends GenStats {
  servedBy: string;
}
const THINK_O = "<think>";
const THINK_C = "</think>";
const estimate = (s: string) => Math.max(1, Math.round(s.length / 4));

async function* sse(res: Response, signal?: AbortSignal): AsyncGenerator<string> {
  const reader = res.body?.getReader();
  if (!reader) throw new Error("The provider returned no stream.");
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, "");
        buf = buf.slice(i + 1);
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function failure(res: Response, vendor: Vendor): Promise<Error> {
  let detail = "";
  try {
    const j = (await res.json()) as { error?: { message?: string } | string; message?: string };
    detail = typeof j.error === "string" ? j.error : (j.error?.message ?? j.message ?? "");
  } catch {
    /* non-JSON body */
  }
  const name = VENDORS[vendor].label;
  if (res.status === 401 || res.status === 403) return new Error(`${name} rejected the key. Check it in the model picker.`);
  if (res.status === 429) return new Error(`${name} rate limit reached. Try again in a moment.`);
  return new Error(`${name} returned ${res.status}${detail ? `: ${detail.slice(0, 160)}` : ""}`);
}

/** One streamed completion. `onText` receives the accumulated raw text, reasoning wrapped in `<think>` for the trace. */
export async function byokChat(model: ByokModel, messages: ChatTurn[], opts: GenOpts, onText: (raw: string) => void): Promise<ByokStats> {
  const route = routeFor(model);
  if (!route) throw new Error(`Add a ${VENDORS[model.routes[0].vendor].label} key to use ${model.label}.`);
  const info = VENDORS[route.vendor];
  const key = keys[route.vendor] ?? "";
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const convo = messages.filter((m) => m.role !== "system");
  const maxTokens = opts.maxTokens ?? 8192;
  const reasoningModel = /^(o\d|gpt-5)/.test(route.api);

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  let body: Record<string, unknown>;
  if (info.wire === "anthropic") {
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    body = { model: route.api, max_tokens: Math.min(maxTokens, 8192), stream: true, ...(system ? { system } : {}), messages: convo, temperature: opts.temperature ?? 0.7 };
  } else {
    if (key) headers.Authorization = `Bearer ${key}`;
    if (route.vendor === "openrouter") headers["X-Title"] = "Apex LLM";
    body = { model: route.api, stream: true, stream_options: { include_usage: true }, messages: [...(system ? [{ role: "system", content: system }] : []), ...convo] };
    if (route.vendor === "openai") body[reasoningModel ? "max_completion_tokens" : "max_tokens"] = maxTokens;
    else body.max_tokens = maxTokens;
    if (!reasoningModel) body.temperature = opts.temperature ?? 0.7;
  }

  const t0 = performance.now();
  const endpoint = route.vendor === "custom" ? normalizeBaseUrl(custom?.baseUrl ?? "") : info.endpoint;
  if (!endpoint) throw new Error("The custom endpoint URL is not valid. Update it in the model picker.");
  const res = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(body), signal: opts.signal });
  if (!res.ok) throw await failure(res, route.vendor);

  let answer = "";
  let thought = "";
  let first = 0;
  let promptTokens = 0;
  let outTokens = 0;
  const flush = () => onText(thought ? `${THINK_O}${thought}${answer ? THINK_C : ""}${answer}` : answer);
  for await (const data of sse(res, opts.signal)) {
    if (!data || data === "[DONE]") continue;
    let j: Record<string, unknown>;
    try {
      j = JSON.parse(data) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (info.wire === "anthropic") {
      const type = j.type as string;
      if (type === "content_block_delta") {
        const d = j.delta as { type?: string; text?: string; thinking?: string };
        if (d.type === "text_delta" && d.text) answer += d.text;
        else if (d.type === "thinking_delta" && d.thinking) thought += d.thinking;
        else continue;
      } else if (type === "message_start") {
        promptTokens = ((j.message as { usage?: { input_tokens?: number } })?.usage?.input_tokens ?? 0) as number;
        continue;
      } else if (type === "message_delta") {
        outTokens = ((j.usage as { output_tokens?: number })?.output_tokens ?? outTokens) as number;
        continue;
      } else if (type === "error") {
        throw new Error(((j.error as { message?: string })?.message ?? "The provider stopped the stream.").slice(0, 200));
      } else continue;
    } else {
      const usage = j.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined;
      if (usage) {
        promptTokens = usage.prompt_tokens ?? promptTokens;
        outTokens = usage.completion_tokens ?? outTokens;
      }
      const d = (j.choices as { delta?: { content?: string; reasoning_content?: string; reasoning?: string } }[] | undefined)?.[0]?.delta;
      if (!d) continue;
      const r = d.reasoning_content ?? d.reasoning;
      if (r) thought += r;
      if (d.content) answer += d.content;
      if (!r && !d.content) continue;
    }
    if (!first) first = performance.now();
    flush();
  }
  const total = performance.now() - t0;
  const tokens = outTokens || estimate(answer + thought);
  const genMs = Math.max(1, total - ((first || t0) - t0));
  return {
    ttftMs: Math.round((first || performance.now()) - t0),
    tps: Math.round((tokens / (genMs / 1000)) * 10) / 10,
    tokens,
    promptTokens: promptTokens || estimate(messages.map((m) => m.content).join("\n")),
    totalMs: Math.round(total),
    servedBy: model.label,
  };
}
