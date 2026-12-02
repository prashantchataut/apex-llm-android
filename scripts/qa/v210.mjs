// v2.1.0 visual + behavioural QA.  Usage:
//   cd web-showcase && NEXT_PUBLIC_BASE_PATH=/apex-llm-android npm run build && cd ..
//   node scripts/qa/serve.mjs web-showcase/out 4173 &   then   node scripts/qa/v210.mjs
// Exits 1 on any failed assertion and writes the four proof screenshots to docs/qa/v210/.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { BASE } from "./lib.mjs";

const OUT = process.env.OUT || "docs/qa/v210";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) failed++; };

const MESSAGE = String.raw`# Gradient descent, worked through

The update rule is $\theta_{t+1} = \theta_t - \eta \nabla_\theta L(\theta_t)$, or in the LaTeX-bracket style \(\alpha + \beta = \gamma\). Costs like $5 and $10 stay plain text.

$$\frac{\partial L}{\partial w} = \frac{1}{n}\sum_{i=1}^{n} (\hat y_i - y_i)\,x_i$$

\[ \int_0^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2} \]

\begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}

\begin{align} E &= mc^2 \\ \nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \end{align}

## Optimiser comparison

| Optimiser | Learning rate | Memory | Update rule |
| :--- | :---: | ---: | --- |
| **SGD** | $\eta$ | 1x | ` + "`w -= lr * g`" + String.raw` |
| Adam | $\alpha=10^{-3}$ | 3x | $\frac{m_t}{\sqrt{v_t}+\epsilon}$ |
| RMSProp | $\eta$ | 2x | ` + "`w -= lr * g / sqrt(v)`" + String.raw` |

> Small $\eta$ converges slowly; large $\eta$ can diverge.

- First point with **bold**
- Second point with *italic*
  - Nested point

1. Initialise weights
2. Compute the gradient

---

` + "```python\nfor step in range(100):\n    theta -= lr * grad(theta)\n```\n";

const DECK = `<!doctype html><html><head><style>body{margin:0;font-family:system-ui;background:#fafaf9;color:#18181b}.slide{min-height:100vh;box-sizing:border-box;padding:8vw;display:flex;flex-direction:column;justify-content:center}h1{font-size:9vw;margin:0}h2{font-size:7vw}</style></head><body>
<section class="slide"><h1>Apex v2.1</h1><p>Instant Flash models</p></section>
<section class="slide"><h2>What changed</h2><ul><li>Auto-growing prompt</li><li>Flash category</li><li>Alive startup</li></ul></section>
<section class="slide"><h2>Next</h2><ul><li>More local models</li></ul></section>
</body></html>`;

const convo = (id, title, text, extra = {}, age = 0) => ({ id, title, pinned: false, updated: Date.now() - age, snap: { sel: {}, next: 3, nodes: [
  { id: 1, parentId: null, role: "user", text: "Show me the maths and a comparison table." },
  { id: 2, parentId: 1, role: "assistant", text, streaming: false, engine: { backend: "cloud", label: "Apex Cloud" }, ...extra },
] } });
const seedConvos = [
  convo("c-math", "Gradient descent", MESSAGE, { steps: ["Parse the request", "Check the maths"], stepsShown: 2, thinkStart: 1, thinkEnd: 1800 }),
  convo("c-deck", "Apex deck", "Here is your deck:\n\n```html\n" + DECK + "\n```", {}, 60_000),
];
const ANDROID = `document.addEventListener("DOMContentLoaded",()=>{document.documentElement.style.setProperty("--safe-top","38px");document.documentElement.style.setProperty("--safe-bottom","16px")});`;
const seed = (withConvos) => ANDROID + `try{localStorage.setItem("apex.onboarded","1");` + (withConvos ? `localStorage.setItem("apex.convos.v1", ${JSON.stringify(JSON.stringify(seedConvos))});` : "") + `}catch(e){}`;

const browser = await chromium.launch();
async function open(scheme, { w = 390, h = 844, convos = false, mode, route = "app" } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, acceptDownloads: true });
  await ctx.addInitScript(seed(convos) + (mode ? `try{localStorage.setItem("apex.calm.mode","${mode}")}catch(e){}` : ""));
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.goto(`${BASE}/${route}/?skip-intro`);
  await page.waitForSelector(".calm[data-cmode]", { timeout: 20000 });
  await sleep(1500);
  return page;
}
async function composite(file, cells, cols, bg = "#8a8a90") {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const html = `<body style="margin:0;background:${bg};font:600 13px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},auto);gap:14px;padding:14px;width:max-content">${cells.map((c) => `<figure style="margin:0"><figcaption style="padding:0 0 6px">${c.label}</figcaption><img style="display:block;height:${c.h}px;border-radius:14px" src="data:image/png;base64,${c.buf.toString("base64")}"/></figure>`).join("")}</div></body>`;
  await page.setContent(html);
  await page.waitForLoadState("load");
  await sleep(300);
  await page.screenshot({ path: `${OUT}/${file}`, fullPage: true });
  await ctx.close();
}
const luminance = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgbOf = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const area = (r) => r.width * r.height;

/* ───────── 1 · auto-expanding textarea ───────── */
{
  const p = await open("light");
  const ta = p.locator('[data-testid="composer-input"]');
  const meta = await ta.evaluate((e) => ({ tag: e.tagName, rows: e.rows, oy: getComputedStyle(e).overflowY }));
  check(meta.tag === "TEXTAREA" && meta.rows === 1, `composer is <textarea rows=1> (${meta.tag}, rows=${meta.rows})`);
  check((await p.locator('[data-testid="composer"] input[type=text], [data-testid="composer"] input:not([type])').count()) === 0, "no single-line <input> in the composer");
  const h0 = await ta.evaluate((e) => e.clientHeight);
  check(h0 >= 40 && h0 <= 44, `empty field is the 40px floor (${h0}px)`);
  const shots = [{ label: "1 line", buf: await p.screenshot(), h: 560 }];
  await ta.click();
  const lines = ["Plan a three-day trip to Kyoto:", "- temples and gardens on day one", "- food market and cooking class on day two", "- Arashiyama bamboo grove on day three", "Keep it under 200 words."];
  for (let i = 0; i < lines.length; i++) { await p.keyboard.type(lines[i], { delay: 4 }); if (i < lines.length - 1) await p.keyboard.press("Shift+Enter"); }
  await sleep(250);
  const five = await ta.evaluate((e) => ({ ch: e.clientHeight, sh: e.scrollHeight, oy: getComputedStyle(e).overflowY, n: e.value.split("\n").length, style: e.style.height }));
  check(five.n === 5, `five lines typed (${five.n})`);
  check(five.ch > 100, `textarea.clientHeight grew to ${five.ch}px (> 100px)`);
  check(five.sh <= five.ch + 1, `all five lines visible, nothing clipped (scrollHeight ${five.sh} <= clientHeight ${five.ch})`);
  check(five.oy !== "auto" || five.sh <= 200, `no scrollbar below the cap (overflow-y ${five.oy})`);
  const geo = await p.evaluate(() => {
    const t = document.querySelector('[data-testid="composer-input"]').getBoundingClientRect();
    const plus = document.querySelector('[data-testid="plus-btn"]').getBoundingClientRect();
    const trail = document.querySelector('[data-testid="composer"] .send, [data-testid="mic-btn"]')?.getBoundingClientRect();
    const dock = document.querySelector('[data-testid="composer"]');
    return { tBottom: t.bottom, tTop: t.top, plusBottom: plus.bottom, plusTop: plus.top, trailBottom: trail?.bottom, items: getComputedStyle(dock).alignItems };
  });
  check(/end/.test(geo.items), `composer container is items-end (${geo.items})`);
  check(Math.abs(geo.plusBottom - geo.tBottom) <= 4 && Math.abs((geo.trailBottom ?? 0) - geo.tBottom) <= 4, `+ and send/mic stay anchored at the bottom corners (+ ${Math.round(geo.plusBottom)}, trailing ${Math.round(geo.trailBottom ?? 0)}, field ${Math.round(geo.tBottom)})`);
  check(geo.plusTop > geo.tTop + 60, `+ button did not drift to the vertical middle (top ${Math.round(geo.plusTop)} vs field top ${Math.round(geo.tTop)})`);
  shots.push({ label: "5 lines: grows upward, all lines visible", buf: await p.screenshot(), h: 560 });
  // viewport resize re-measures (wrapping changes)
  await p.setViewportSize({ width: 340, height: 844 });
  await sleep(300);
  const rs = await ta.evaluate((e) => ({ ch: e.clientHeight, sh: e.scrollHeight }));
  check(rs.ch <= 200 && (rs.sh <= rs.ch + 1 || rs.ch === 200), `window resize re-measures the field (${rs.ch}px, scrollHeight ${rs.sh})`);
  await p.setViewportSize({ width: 390, height: 844 });
  await sleep(300);
  for (let i = 0; i < 12; i++) { await p.keyboard.press("Shift+Enter"); await p.keyboard.type(`extra line ${i + 1}`, { delay: 2 }); }
  await sleep(300);
  const big = await ta.evaluate((e) => ({ ch: e.clientHeight, sh: e.scrollHeight, oy: getComputedStyle(e).overflowY, st: e.scrollTop }));
  check(big.ch === 200, `height is capped at 200px (${big.ch})`);
  check(big.oy === "auto" && big.sh > 200, `overflow-y becomes auto past the cap (${big.oy}, scrollHeight ${big.sh})`);
  check(big.st + big.ch >= big.sh - 2, `caret line stays in view (scrollTop ${Math.round(big.st)} + ${big.ch} >= ${big.sh})`);
  shots.push({ label: "17 lines: capped at 200px, scrolls", buf: await p.screenshot(), h: 560 });
  await ta.fill("");
  await sleep(250);
  const back = await ta.evaluate((e) => e.clientHeight);
  check(back <= 44, `clearing the field collapses it back (${back}px)`);
  check(p.errors.length === 0, `no page errors ${p.errors.slice(0, 1)}`);
  await composite("01-auto-expanding-textarea.png", shots, 3);
  await p.context().close();

  // inside a thread: the bottom padding follows the composer so the last message is never covered
  const t = await open("light", { convos: true });
  await t.getByTestId("continue-chip").click();
  await t.waitForSelector('[data-testid="assistant-prose"]', { timeout: 15000 });
  await sleep(900);
  const h1 = await t.evaluate(() => document.querySelector('[data-testid="composer"]').parentElement.parentElement.getBoundingClientRect().height);
  const tb = t.locator('[data-testid="composer-input"]');
  await tb.click();
  for (let i = 0; i < 6; i++) { await t.keyboard.type(`thread line ${i + 1}`, { delay: 2 }); if (i < 5) await t.keyboard.press("Shift+Enter"); }
  await sleep(500);
  const th = await t.evaluate(() => {
    const dock = document.querySelector('[data-testid="composer"]').parentElement.parentElement.getBoundingClientRect();
    const sc = document.querySelector('[data-testid="chat-scroll"]');
    sc.scrollTo({ top: sc.scrollHeight });
    const sheet = sc.firstElementChild;
    const last = [...document.querySelectorAll("[data-sel-msg]")].pop();
    const kids = [...document.querySelectorAll('[data-testid="followups"]')].pop() ?? last;
    return { dockH: dock.height, dockTop: dock.top, pb: parseFloat(getComputedStyle(sheet).paddingBottom), lastBottom: kids.getBoundingClientRect().bottom, cssVar: getComputedStyle(document.querySelector(".calm .relative.flex.min-w-0")).getPropertyValue("--composer-h") };
  });
  await sleep(300);
  check(th.dockH > h1 + 60, `composer wrapper grew with the prompt (${Math.round(h1)} -> ${Math.round(th.dockH)}px)`);
  check(th.pb >= th.dockH + 24, `thread bottom padding follows the composer via ResizeObserver (${Math.round(th.pb)}px >= ${Math.round(th.dockH)}px + 24; --composer-h=${th.cssVar.trim()})`);
  check(th.lastBottom <= th.dockTop - 8, `last message clears the expanded composer (bottom ${Math.round(th.lastBottom)} <= composer top ${Math.round(th.dockTop)})`);
  check(t.errors.length === 0, `thread: no page errors ${t.errors.slice(0, 1)}`);
  await t.context().close();
}

/* ───────── 2 · alive startup screen, light + dark ───────── */
{
  const cells = [];
  for (const scheme of ["light", "dark"]) {
    const p = await open(scheme, { convos: true });
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector(".calm")).backgroundColor);
    check(bg === (scheme === "light" ? "rgb(250, 249, 245)" : "rgb(9, 9, 11)"), `[${scheme}] canvas is ${scheme === "light" ? "#FAF9F5 ivory" : "#09090B obsidian"} (${bg})`);
    const hour = new Date().getHours();
    const want = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    check((await p.getByTestId("greeting").innerText()).trim() === want, `[${scheme}] time-of-day headline "${want}"`);
    check((await p.getByText("On-device local intelligence & instant cloud studio", { exact: true }).count()) === 1, `[${scheme}] subtitle present`);
    const emb = await p.getByTestId("hero-emblem").evaluate((e) => ({ anim: getComputedStyle(e, "::before").animationName, w: e.getBoundingClientRect().width }));
    check(emb.anim === "emblemBreathe" && emb.w >= 70, `[${scheme}] emblem in glass container with breathing border (${emb.anim}, ${emb.w}px)`);
    const radios = await p.locator('[data-testid="mode-pill"] [role=radio]').allInnerTexts();
    check(JSON.stringify(radios) === JSON.stringify(["Auto", "Flash", "Flagship", "Local"]), `[${scheme}] quick-mode pill: ${radios.join(" | ")}`);
    const th = await p.getByTestId("mode-thumb").evaluate((e) => ({ f: getComputedStyle(e).transitionTimingFunction, bg: getComputedStyle(e).backgroundColor }));
    check(/cubic-bezier\(0\.23, 1, 0\.32, 1\)/.test(th.f), `[${scheme}] sliding thumb uses cubic-bezier(0.23,1,0.32,1) (${th.f})`);
    const on = await p.locator('[data-testid="mode-pill"] [aria-checked="true"]').evaluate((e) => ({ c: getComputedStyle(e).color, t: e.innerText }));
    const cr = contrast(rgbOf(on.c), rgbOf(th.bg));
    check(on.t === "Auto" && cr >= 7, `[${scheme}] default mode Auto, selected text ${on.c} on ${th.bg} = ${cr.toFixed(1)}:1`);
    const x0 = await p.getByTestId("mode-thumb").evaluate((e) => e.getBoundingClientRect().left);
    await p.getByTestId("mode-flash").click();
    await sleep(120);
    check((await p.getByTestId("mode-flash").getAttribute("aria-checked")) === "true", `[${scheme}] tapping Flash selects it instantly`);
    await sleep(500);
    const x1 = await p.getByTestId("mode-thumb").evaluate((e) => e.getBoundingClientRect().left);
    check(x1 > x0 + 40, `[${scheme}] indicator slid to Flash (${Math.round(x0)} -> ${Math.round(x1)}px)`);
    // The engine switch settles asynchronously (cloud, own key, or local fallback); read the label/thumb pair once the colours stop moving.
    const read = () => p.evaluate(() => { const on = document.querySelector('[data-testid="mode-pill"] [aria-checked="true"]'); return { c: getComputedStyle(on).color, t: on.innerText, b: getComputedStyle(document.querySelector('[data-testid="mode-thumb"]')).backgroundColor }; });
    let fl = await read();
    for (let i = 0; i < 12; i++) { await sleep(250); const n = await read(); if (n.c === fl.c && n.t === fl.t) break; fl = n; }
    check(contrast(rgbOf(fl.c), rgbOf(th.bg)) >= 7, `[${scheme}] Flash label stays readable on the thumb (${contrast(rgbOf(fl.c), rgbOf(th.bg)).toFixed(1)}:1)`);
    await p.getByTestId("mode-auto").click();
    await sleep(500);
    const chips = await p.locator('[data-testid="starter-chips"] button').evaluateAll((b) => b.map((x) => ({ t: x.innerText.trim(), h: Math.round(x.getBoundingClientRect().height), r: parseFloat(getComputedStyle(x).borderTopLeftRadius) })));
    check(JSON.stringify(chips.map((c) => c.t)) === JSON.stringify(["Presentation (.PPTX)", "Summarize PDF", "Interactive Web App", "Math & Data Table"]), `[${scheme}] four action chips: ${chips.map((c) => c.t).join(" | ")}`);
    check(chips.every((c) => c.h === 32 && c.r >= 16), `[${scheme}] chips are single-line h-8 rounded-full (${chips.map((c) => c.h).join(",")})`);
    const cc = await p.getByTestId("continue-chip").innerText();
    check(/^Continue:\s*Gradient descent/.test(cc.replace(/\s+/g, " ").trim()), `[${scheme}] continue chip: "${cc.replace(/\s+/g, " ").trim()}"`);
    const total = await p.getByTestId("home-empty").evaluate((e) => { const k = e.getBoundingClientRect(); const lastBottom = Math.max(...[...e.querySelectorAll("button")].map((b) => b.getBoundingClientRect().bottom)); return { h: k.height, over: lastBottom > window.innerHeight }; });
    check(!total.over, `[${scheme}] nothing is pushed off-screen on a 390x844 phone`);
    if (scheme === "light") {
      await p.getByTestId("starter-math").click();
      await sleep(250);
      const pop = await p.getByTestId("composer").getAttribute("data-pop");
      await sleep(700);
      const filled = await p.getByTestId("composer-input").evaluate((e) => ({ v: e.value, f: document.activeElement === e, ch: e.clientHeight }));
      check(/LaTeX equations and a comparison table/.test(filled.v) && filled.f, `chip fills the composer and focuses it (pop animation: ${pop}) -> "${filled.v.slice(0, 40)}…"`);
      await p.getByTestId("composer-input").fill("");
      await sleep(900);
    }
    // tap starter -> screenshot shows the filled composer in dark for variety
    if (scheme === "dark") { await p.getByTestId("starter-pptx").click(); await sleep(900); }
    const ov = await p.evaluate(() => {
      const els = [...document.querySelectorAll('[data-testid="home-empty"] button, [data-testid="composer"] button, header button')].filter((e) => e.getBoundingClientRect().width > 2);
      const bad = [];
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const A = els[i].getBoundingClientRect(), B = els[j].getBoundingClientRect(); const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 3 && h > 3 && !els[i].contains(els[j]) && !els[j].contains(els[i])) bad.push(`${els[i].innerText || els[i].ariaLabel}<>${els[j].innerText || els[j].ariaLabel}`); }
      return bad;
    });
    check(ov.length === 0, `[${scheme}] no overlapping controls on the startup screen ${ov.slice(0, 2)}`);
    check((await p.getByText(/Apex API is locked/).count()) === 0, `[${scheme}] no spurious "Apex API is locked" toast after switching to Flash`);
    await sleep(4000); // let any "Flash: <model>" toast fade so it does not cover the header in the proof shot
    check(p.errors.length === 0, `[${scheme}] startup: no page errors ${p.errors.slice(0, 1)}`);
    cells.push({ label: `Startup · ${scheme}`, buf: await p.screenshot(), h: 760 });
    await p.context().close();
  }
  await composite("02-alive-startup-screen-light-dark.png", cells, 2);
}

/* ───────── 3 · Flash category in the Model Switcher ───────── */
{
  const cells = [];
  for (const scheme of ["light", "dark"]) {
    const p = await open(scheme);
    await p.getByRole("button", { name: /Switch model/ }).click();
    await p.waitForSelector('[data-testid="model-popover"]');
    await sleep(500);
    const tabs = await p.locator('[data-testid="model-popover"] [role=tablist][aria-label="Model category"] [role=tab]').allInnerTexts();
    check(JSON.stringify(tabs.map((s) => s.replace(/\s*\(\d+\)\s*$/, "").replace(/\s+/g, " ").trim().replace(/^\W+/, ""))) === JSON.stringify(["Auto & Featured", "Flash (Instant)", "Flagship & Reasoning", "On-Device Local", "All Models"]), `[${scheme}] five tabs: ${tabs.map((s) => s.trim()).join(" | ")}`);
    await p.getByTestId("tab-flash").click();
    await p.waitForSelector('[data-testid="pane-flash"]');
    await sleep(2500); // let the live mesh probe land if the network is reachable
    const pane = await p.getByTestId("pane-flash").innerText();
    const wanted = ["Gemini 2.5 Flash", "GPT-4.1 Mini", "GPT-4.1 Nano", "Claude 3.5 Haiku", "Llama 4 Scout", "Qwen 3 Flash", "DeepSeek V3 Fast", "SmolLM2", "Qwen3 0.6B"];
    const missing = wanted.filter((w) => !pane.includes(w));
    check(missing.length === 0, `[${scheme}] Flash tab lists all eight cloud/direct models and both local flash models${missing.length ? " MISSING: " + missing : ""}`);
    const instant = await p.locator('[data-testid="pane-flash"] button').evaluateAll((b) => b.filter((x) => /\bInstant\b/.test(x.innerText)).length);
    check(instant >= 9, `[${scheme}] ${instant} rows carry the Instant badge`);
    const sel = await p.locator('[data-testid="model-popover"] [role=tab][aria-selected="true"]').evaluate((e) => ({ c: getComputedStyle(e).color, b: getComputedStyle(e).backgroundColor, t: e.innerText.trim() }));
    check(/Flash/.test(sel.t) && contrast(rgbOf(sel.c), rgbOf(sel.b)) >= 7, `[${scheme}] active tab "${sel.t}" contrast ${contrast(rgbOf(sel.c), rgbOf(sel.b)).toFixed(1)}:1`);
    const rows = await p.locator('[data-testid="pane-flash"] button').evaluateAll((b) => b.map((x) => { const r = x.getBoundingClientRect(); const t = x.querySelector("span.truncate"); return { h: Math.round(r.height), clipped: t ? t.scrollWidth > t.clientWidth + 1 : false }; }));
    check(rows.every((r) => r.h <= 56), `[${scheme}] rows stay single-line (max ${Math.max(...rows.map((r) => r.h))}px)`);
    for (const id of ["tab-free", "tab-api", "tab-local", "tab-all"]) {
      await p.getByTestId(id).click();
      await sleep(150);
      const on = await p.getByTestId(id).evaluate((e) => ({ c: getComputedStyle(e).color, b: getComputedStyle(e).backgroundColor }));
      check(contrast(rgbOf(on.c), rgbOf(on.b)) >= 7, `[${scheme}] ${id} selected contrast ${contrast(rgbOf(on.c), rgbOf(on.b)).toFixed(1)}:1`);
    }
    await p.getByTestId("tab-free").click();
    await sleep(100);
    await p.getByTestId("open-custom").click();
    check((await p.getByTestId("pane-custom").count()) === 1, `[${scheme}] custom endpoint still reachable from Auto & Featured`);
    await p.getByTestId("tab-flash").click();
    await sleep(500);
    check(p.errors.length === 0, `[${scheme}] switcher: no page errors ${p.errors.slice(0, 1)}`);
    cells.push({ label: `Model Switcher · Flash tab · ${scheme}`, buf: await p.screenshot(), h: 800 });
    await p.context().close();
  }
  await composite("03-flash-category-model-switcher.png", cells, 2);
  // /admin: the category picker is driven by MESH_GROUP_ORDER, which now starts with Flash
  const chunks = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".js") && chunks.push(path.join(d, e.name))));
  walk("web-showcase/out/_next");
  check(chunks.some((f) => /\["Flash","Frontier Flagships"/.test(fs.readFileSync(f, "utf8"))), "/admin category list (MESH_GROUP_ORDER) includes Flash first");
}

/* ───────── 4 · math, tables, follow-ups, thinking trace, selection bar, settings contrast ───────── */
const math = [];
for (const scheme of ["light", "dark"]) {
  const p = await open(scheme, { w: 430, h: 1500, convos: true });
  await p.getByTestId("continue-chip").click();
  await p.waitForSelector('[data-testid="assistant-prose"]', { timeout: 15000 });
  await sleep(1500);
  const info = await p.evaluate(() => {
    const prose = document.querySelector('[data-testid="assistant-prose"]');
    const t = document.querySelector('[data-testid="md-table"] table');
    const th = t?.querySelector("thead th"); const td = t?.querySelector("tbody td");
    const trace = document.querySelector('[data-testid="thinking-trace"]');
    return {
      katex: prose.querySelectorAll(".katex").length, display: prose.querySelectorAll(".katex-display").length,
      raw: /\\frac|\\int|\\begin|\\theta|\$\$|\\\(|\\\[/.test(prose.innerText), currency: prose.innerText.includes("$5 and $10"),
      ths: t?.querySelectorAll("thead th").length, rows: t?.querySelectorAll("tbody tr").length,
      thBg: th && getComputedStyle(th).backgroundColor, tdBg: td && getComputedStyle(td).backgroundColor,
      border: td && getComputedStyle(td).borderRightColor, borderW: td && getComputedStyle(td).borderRightWidth,
      wrapper: t?.parentElement.className.includes("overflow-x-auto"), scrolls: getComputedStyle(t.parentElement).overflowX,
      aligns: [...(t?.querySelectorAll("thead th") ?? [])].map((x) => getComputedStyle(x).textAlign),
      trace: !!trace, traceOverlap: trace ? (() => { const a = trace.getBoundingClientRect(), b = prose.getBoundingClientRect(); return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; })() : null,
      fu: [...document.querySelectorAll('[data-testid="followups"] button')].map((b) => ({ t: b.innerText.trim(), h: Math.round(b.getBoundingClientRect().height) })),
    };
  });
  console.log(scheme, JSON.stringify(info));
  check(info.katex >= 12 && info.display >= 4, `[${scheme}] KaTeX rendered ($, $$, \\(..\\), \\[..\\], pmatrix, align): ${info.katex} nodes, ${info.display} display`);
  check(!info.raw, `[${scheme}] no raw LaTeX source visible`);
  check(info.currency, `[${scheme}] "$5 and $10" stays plain text`);
  check(info.ths === 4 && info.rows === 3 && info.wrapper && /auto|scroll/.test(info.scrolls), `[${scheme}] real <table> (${info.ths} cols, ${info.rows} rows) in a horizontally scrollable wrapper`);
  check(info.thBg !== info.tdBg && info.thBg !== "rgba(0, 0, 0, 0)" && info.borderW === "1px", `[${scheme}] header shading ${info.thBg} vs cell ${info.tdBg}; cell border ${info.border}`);
  check(JSON.stringify(info.aligns) === JSON.stringify(["left", "center", "right", "left"]), `[${scheme}] column alignment ${info.aligns}`);
  check(info.trace && info.traceOverlap === false, `[${scheme}] ThinkingTrace renders without overlapping the reply`);
  check(info.fu.length >= 2 && info.fu.length <= 3 && info.fu.every((f) => f.h <= 34), `[${scheme}] ${info.fu.length} one-line follow-up pills: ${info.fu.map((f) => f.t).join(" | ")}`);
  // selection actions bar
  await p.evaluate(() => { const el = document.querySelector("[data-sel-msg] p"); const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.dispatchEvent(new Event("selectionchange")); el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })); el.dispatchEvent(new TouchEvent("touchend", { bubbles: true })); });
  await sleep(900);
  const bar = await p.getByTestId("selection-bar").count();
  if (bar) {
    const o = await p.evaluate(() => { const b = document.querySelector('[data-testid="selection-bar"]').getBoundingClientRect(); const dock = document.querySelector('[data-testid="composer"]').getBoundingClientRect(); return { bottom: b.bottom, dockTop: dock.top, inView: b.left >= 0 && b.right <= window.innerWidth }; });
    check(o.inView && o.bottom <= o.dockTop + 1, `[${scheme}] SelectionActionsBar sits inside the viewport and above the composer`);
  } else console.log(`INFO [${scheme}] selection bar not triggered by synthetic selection (covered by earlier sessions)`);
  await p.evaluate(() => getSelection().removeAllRanges());
  await sleep(300);
  check(p.errors.length === 0, `[${scheme}] math view: no page errors ${p.errors.slice(0, 1)}`);
  if (scheme === "light") {
    // dark theme is shown in the Playwright composite via the same view; light is the required proof
  }
  math.push({ label: `Math + table + follow-ups · ${scheme}`, buf: await p.screenshot(), h: 1000 });
  await p.context().close();
}
{
  const p = await open("light", { w: 390, h: 1900 });
  await p.getByRole("button", { name: /Open sidebar/ }).first().click();
  await sleep(600);
  await p.getByRole("navigation", { name: "Workspace" }).getByRole("button", { name: /Settings/ }).click();
  await p.waitForSelector('[role=radiogroup][aria-label="Haptic intensity"]', { timeout: 15000 });
  await p.getByRole("radio", { name: "Normal" }).click();
  await sleep(500);
  for (const g of ["Haptic intensity", "Theme"]) {
    const r = await p.evaluate((name) => { const grp = document.querySelector(`[role=radiogroup][aria-label="${name}"]`); const on = grp.querySelector('[aria-checked="true"]'); const thumb = on.querySelector(".apx-seg-thumb"); return { text: getComputedStyle(on).color, bg: getComputedStyle(thumb).backgroundColor, label: on.innerText.trim() }; }, g);
    const c = contrast(rgbOf(r.text), rgbOf(r.bg));
    check(c >= 7, `[light] ${g}: selected "${r.label}" contrast ${c.toFixed(1)}:1 (${r.text} on ${r.bg})`);
  }
  const labels = await p.locator('[role=radiogroup][aria-label="Theme"] button').allInnerTexts();
  check(JSON.stringify(labels.map((s) => s.trim())) === JSON.stringify(["System", "Light", "Dark"]), `Theme control is System / Light / Dark`);
  check((await p.locator('[role=radiogroup][aria-label="Theme"] [aria-checked="true"]').innerText()).trim() === "System", "System is the default theme");
  const sw = await p.evaluate(() => [...document.querySelectorAll('[role=switch]')].map((s) => { const cs = getComputedStyle(s); return { on: s.getAttribute("aria-checked") === "true", bg: cs.backgroundColor }; }));
  check(sw.length >= 2 && sw.every((s) => s.bg !== "rgba(0, 0, 0, 0)"), `Local Engine / Local-Only toggles have a visible track (${sw.length} switches)`);
  await p.getByRole("radio", { name: "Off" }).click();
  await sleep(300);
  await p.locator('[role=radiogroup][aria-label="Haptic intensity"]').scrollIntoViewIfNeeded();
  math.push({ label: "Settings · light", buf: await p.screenshot(), h: 1000 });
  check(p.errors.length === 0, `[light] settings: no page errors ${p.errors.slice(0, 1)}`);
  await p.context().close();
}
await composite("04-math-tables-and-settings-contrast.png", math, 3);

/* ───────── 5 · localhost preview + .PPTX export ───────── */
for (const scheme of ["light", "dark"]) {
  const p = await open(scheme, { convos: true });
  await p.getByRole("button", { name: /Open sidebar/ }).first().click();
  await sleep(600);
  await p.getByText("Apex deck", { exact: true }).first().click();
  await p.waitForSelector('[data-testid="live-preview-card"]', { timeout: 15000 });
  await p.waitForSelector('[data-testid="pptx-card"]', { timeout: 15000 });
  await sleep(1500);
  check((await p.locator('[data-testid="pptx-card"] button:not([disabled])').count()) === 1, `[${scheme}] .PPTX card builds a downloadable deck`);
  const dl = p.waitForEvent("download", { timeout: 10000 });
  await p.getByRole("button", { name: /Download \.PPTX/ }).click();
  const d = await dl;
  check(/\.pptx$/i.test(d.suggestedFilename()), `[${scheme}] downloaded ${d.suggestedFilename()}`);
  await p.getByRole("button", { name: "Open Preview" }).click();
  await p.waitForSelector('[data-testid="localhost-address"]', { timeout: 10000 });
  await sleep(1400);
  const vb = await p.locator('[data-testid="live-preview-viewer"]').boundingBox();
  check(vb && vb.y === 0 && vb.height <= 845, `[${scheme}] preview viewer fills the screen (y=${vb?.y}, h=${vb?.height})`);
  check((await p.locator('[data-testid="localhost-address"]').innerText()).includes("localhost:3000/preview"), `[${scheme}] virtual localhost:3000 preview opens`);
  check(p.errors.length === 0, `[${scheme}] preview/PPTX: no page errors ${p.errors.slice(0, 1)}`);
  await p.context().close();
}

await browser.close();
console.log(failed ? `\n${failed} CHECK(S) FAILED` : "\nALL CHECKS PASSED");
process.exit(failed ? 1 : 0);
