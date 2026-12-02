// v2.0.0 visual QA. Usage: node scripts/qa/serve.mjs web-showcase/out 4173 &  then  node scripts/qa/v200.mjs
// Asserts (exit 1 on any failure) and writes the four proof screenshots to docs/qa/v200/.
import { chromium } from "playwright";
import fs from "node:fs";
import { BASE } from "./lib.mjs";

const OUT = process.env.OUT || "docs/qa/v200";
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
| **SGD** | $\eta$ | 1x | \`w -= lr * g\` |
| Adam | $\alpha=10^{-3}$ | 3x | $\frac{m_t}{\sqrt{v_t}+\epsilon}$ |
| RMSProp | $\eta$ | 2x | \`w -= lr * g / sqrt(v)\` |

> Small $\eta$ converges slowly; large $\eta$ can diverge.

- First point with **bold**
- Second point with *italic*
  - Nested point

1. Initialise weights
2. Compute the gradient

---

\`\`\`python
for step in range(100):
    theta -= lr * grad(theta)
\`\`\`
`.replace(/\\`/g, "`");

const DECK = `<!doctype html><html><head><style>body{margin:0;font-family:system-ui;background:#fafaf9;color:#18181b}.slide{min-height:100vh;box-sizing:border-box;padding:8vw;display:flex;flex-direction:column;justify-content:center}h1{font-size:9vw;margin:0}h2{font-size:7vw}</style></head><body>
<section class="slide"><h1>Apex v2.0</h1><p>A calmer way to run models</p></section>
<section class="slide"><h2>What changed</h2><ul><li>Calm startup screen</li><li>Readable math</li><li>Real tables</li></ul></section>
<section class="slide"><h2>Next</h2><ul><li>Voice dictation</li><li>Read aloud</li></ul></section>
</body></html>`;

const convo = (id, title, text) => ({ id, title, pinned: false, updated: Date.now(), snap: { sel: {}, next: 3, nodes: [
  { id: 1, parentId: null, role: "user", text: "Show me the maths and a comparison table." },
  { id: 2, parentId: 1, role: "assistant", text, streaming: false, engine: { backend: "cloud", label: "Apex Cloud" } },
] } });
const seedConvos = [convo("c-math", "Gradient descent", MESSAGE), convo("c-deck", "Apex deck", "Here is your deck:\n\n```html\n" + DECK + "\n```")];
const ANDROID = `document.addEventListener("DOMContentLoaded",()=>{document.documentElement.style.setProperty("--safe-top","38px");document.documentElement.style.setProperty("--safe-bottom","16px")});`;
// init scripts also run inside the sandboxed preview iframe, where localStorage throws: guard it.
const seed = (withConvos) => ANDROID + `try{localStorage.setItem("apex.onboarded","1");` + (withConvos ? `localStorage.setItem("apex.convos.v1", ${JSON.stringify(JSON.stringify(seedConvos))});` : "") + `}catch(e){}`;

const browser = await chromium.launch();
async function open(scheme, { w = 390, h = 844, convos = false, mode } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, acceptDownloads: true });
  await ctx.addInitScript(seed(convos) + (mode ? `try{localStorage.setItem("apex.calm.mode","${mode}")}catch(e){}` : ""));
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.goto(`${BASE}/app/?skip-intro`);
  await page.waitForSelector(".calm[data-cmode]", { timeout: 20000 });
  await sleep(1400);
  return page;
}
/** Side-by-side / grid composite so one PNG proves both themes. */
async function composite(file, cells, cols) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const html = `<body style="margin:0;background:#8a8a90;font:600 13px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},auto);gap:14px;padding:14px;width:max-content">${cells.map((c) => `<figure style="margin:0"><figcaption style="padding:0 0 6px">${c.label}</figcaption><img style="display:block;height:${c.h}px;border-radius:14px" src="data:image/png;base64,${c.buf.toString("base64")}"/></figure>`).join("")}</div></body>`;
  await page.setContent(html);
  await page.waitForLoadState("load");
  await sleep(300);
  await page.screenshot({ path: `${OUT}/${file}`, fullPage: true });
  await ctx.close();
}
const luminance = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const rgbOf = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);

/* ───────── 1 · startup, system theme default, light + dark ───────── */
const startup = [];
for (const scheme of ["light", "dark"]) {
  const p = await open(scheme);
  const root = await p.evaluate(() => ({ dark: document.documentElement.classList.contains("dark"), cmode: document.querySelector(".calm").dataset.cmode, stored: localStorage.getItem("apex.calm.mode") }));
  check(root.cmode === scheme && root.dark === (scheme === "dark") && root.stored === null, `[${scheme}] first launch follows the system (data-cmode=${root.cmode}, html.dark=${root.dark}, nothing stored)`);
  check((await p.locator('[data-testid^="card-"]').count()) === 0, `[${scheme}] no template cards on the startup screen`);
  check((await p.locator('[data-testid="home-empty"]').count()) === 1, `[${scheme}] calm empty state present`);
  const greens = await p.evaluate(() => [...document.querySelectorAll(".calm *")].filter((e) => {
    const r = e.getBoundingClientRect(); if (!r.width || r.width > 14 || r.height > 14 || r.width < 3) return false;
    const cs = getComputedStyle(e); if (parseFloat(cs.borderTopLeftRadius) < r.width / 2 - 1) return false;
    const m = cs.backgroundColor.match(/[\d.]+/g); if (!m) return false; const [r1, g, b] = m.map(Number);
    return (m[3] === undefined || +m[3] > 0.2) && g > r1 + 20 && g > b + 10;
  }).length);
  check(greens === 0, `[${scheme}] zero green status dots (found ${greens})`);
  check((await p.locator('[data-testid="live-btn"]').count()) === 0 && (await p.getByText(/live voice/i).count()) === 0, `[${scheme}] no standalone Live Voice entry point`);
  const inside = await p.locator('[data-testid="composer"] button:visible').evaluateAll((b) => b.map((x) => x.getAttribute("aria-label")));
  check(inside.length === 2 && /Add/.test(inside[0]) && /Dictate/.test(inside[1]), `[${scheme}] composer shows only "+" and mic: ${JSON.stringify(inside)}`);
  if (scheme === "dark") {
    await p.emulateMedia({ colorScheme: "light" });
    await sleep(400);
    check(await p.evaluate(() => !document.documentElement.classList.contains("dark") && document.querySelector(".calm").dataset.cmode === "light"), "live OS change dark -> light re-themes without reload");
    await p.emulateMedia({ colorScheme: "dark" });
    await sleep(300);
  }
  // header must clear the 38px Android status bar
  const top = await p.evaluate(() => Math.round(document.querySelector("header").getBoundingClientRect().top + parseFloat(getComputedStyle(document.querySelector("header")).paddingTop)));
  check(top >= 38, `[${scheme}] header content starts below the status bar (${top}px >= 38px)`);
  startup.push({ label: `Startup · ${scheme}`, buf: await p.screenshot(), h: 700 });
  if (scheme === "light") {
    await p.locator("textarea").fill("hello");
    await p.waitForFunction(() => document.querySelectorAll('[data-testid="composer"] button').length === 2, null, { timeout: 4000 }).catch(() => {});
    await sleep(200);
    const after = await p.locator('[data-testid="composer"] button:visible').evaluateAll((b) => b.map((x) => x.getAttribute("aria-label")));
    check(after.length === 2 && after[1] === "Send", `typing morphs the mic into Send: ${JSON.stringify(after)}`);
    await p.locator("textarea").fill("");
    await sleep(400);
    await p.locator('[data-testid="plus-btn"]').click();
    await sleep(350);
    const items = await p.locator('[data-testid="plus-menu"] [role=menuitem]').allInnerTexts();
    check(JSON.stringify(items.map((t) => t.trim())) === JSON.stringify(["Attach PDF", "Upload image", "GitHub file"]), `+ menu offers PDF / image / GitHub file: ${JSON.stringify(items)}`);
  }
  check(p.errors.length === 0, `[${scheme}] no page errors ${p.errors.slice(0, 1)}`);
  await p.context().close();
}
await composite("01-startup-clean-light-and-dark.png", startup, 2);

/* ───────── 2 · rendered LaTeX + HTML table ───────── */
const math = [];
for (const scheme of ["light", "dark"]) {
  const p = await open(scheme, { w: 430, h: 1500, convos: true });
  await p.getByRole("button", { name: /Open sidebar/ }).first().click();
  await sleep(600);
  await p.getByText("Gradient descent", { exact: true }).first().click();
  await p.waitForSelector('[data-testid="assistant-prose"]', { timeout: 15000 });
  await sleep(1200);
  const info = await p.evaluate(() => {
    const prose = document.querySelector('[data-testid="assistant-prose"]');
    const t = document.querySelector('[data-testid="md-table"] table');
    return {
      katex: prose.querySelectorAll(".katex").length, display: prose.querySelectorAll(".katex-display").length,
      raw: /\\frac|\\int|\\begin|\\theta|\$\$|\\\(|\\\[/.test(prose.innerText),
      currency: prose.innerText.includes("$5 and $10"),
      ths: t?.querySelectorAll("thead th").length, rows: t?.querySelectorAll("tbody tr").length,
      aligns: [...(t?.querySelectorAll("thead th") ?? [])].map((x) => getComputedStyle(x).textAlign),
      cellMath: t?.querySelectorAll("td .katex").length, cellBold: t?.querySelectorAll("td strong").length, cellCode: t?.querySelectorAll("td code").length,
      headings: prose.querySelectorAll("h1,h2").length, lis: prose.querySelectorAll("li").length, quote: prose.querySelectorAll("blockquote").length, hr: prose.querySelectorAll("hr").length,
      code: document.querySelectorAll("pre").length,
      wrapper: t?.parentElement.className.includes("overflow-x-auto"),
    };
  });
  console.log(scheme, JSON.stringify(info));
  check(info.katex >= 12 && info.display >= 4, `[${scheme}] KaTeX rendered ($, $$, \\(..\\), \\[..\\], pmatrix, align): ${info.katex} nodes, ${info.display} display`);
  check(!info.raw, `[${scheme}] no raw LaTeX source visible in the message`);
  check(info.currency, `[${scheme}] "$5 and $10" is left as plain text`);
  check(info.ths === 4 && info.rows === 3 && info.wrapper, `[${scheme}] real <table> with ${info.ths} columns, ${info.rows} rows in a scroll wrapper`);
  check(JSON.stringify(info.aligns) === JSON.stringify(["left", "center", "right", "left"]), `[${scheme}] column alignment ${info.aligns}`);
  check(info.cellMath >= 3 && info.cellBold >= 1 && info.cellCode >= 2, `[${scheme}] bold / code / KaTeX render inside cells`);
  check(info.headings >= 2 && info.lis >= 5 && info.quote === 1 && info.hr >= 1, `[${scheme}] headings, lists, blockquote, rule render`);
  check(p.errors.length === 0, `[${scheme}] no page errors ${p.errors.slice(0, 1)}`);
  math.push({ label: `Math + table · ${scheme}`, buf: await p.screenshot(), h: 1000 });
  await p.context().close();
}
await composite("02-rendered-latex-math-and-tables.png", math, 2);

/* ───────── 3 · settings in light mode: haptics + theme contrast ───────── */
{
  const p = await open("light", { w: 390, h: 1900 });
  await p.getByRole("button", { name: /Open sidebar/ }).first().click();
  await sleep(600);
  await p.getByRole("navigation", { name: "Workspace" }).getByRole("button", { name: /Settings/ }).click();
  await p.waitForSelector('[role=radiogroup][aria-label="Haptic intensity"]', { timeout: 15000 });
  await p.getByRole("radio", { name: "Normal" }).click();
  await p.getByRole("radio", { name: "Light", exact: true }).click();
  await sleep(900);
  for (const g of ["Haptic intensity", "Theme"]) {
    const r = await p.evaluate((name) => {
      const grp = document.querySelector(`[role=radiogroup][aria-label="${name}"]`);
      const on = grp.querySelector('[aria-checked="true"]');
      const thumb = on.querySelector(".apx-seg-thumb");
      return { text: getComputedStyle(on).color, bg: getComputedStyle(thumb).backgroundColor, label: on.innerText.trim() };
    }, g);
    const c = contrast(rgbOf(r.text), rgbOf(r.bg));
    check(c >= 7, `[light] ${g}: selected "${r.label}" contrast ${c.toFixed(1)}:1 (text ${r.text} on ${r.bg})`);
  }
  const labels = await p.locator('[role=radiogroup][aria-label="Theme"] button').allInnerTexts();
  check(JSON.stringify(labels.map((s) => s.trim())) === JSON.stringify(["System", "Light", "Dark"]), `Theme control is System / Light / Dark: ${JSON.stringify(labels)}`);
  await p.getByRole("radio", { name: "System" }).click();
  await sleep(400);
  const hap = p.locator('[role=radiogroup][aria-label="Haptic intensity"]');
  await hap.scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${OUT}/03-settings-light-mode-contrast.png` });
  check(p.errors.length === 0, `[light] settings: no page errors ${p.errors.slice(0, 1)}`);
  await p.context().close();
}

/* ───────── 4 · model switcher + localhost / PPTX preview, light + dark ───────── */
const cells = [];
for (const scheme of ["light", "dark"]) {
  const p = await open(scheme, { convos: true });
  await p.getByRole("button", { name: /Switch model/ }).click();
  await p.waitForSelector('[data-testid="model-popover"]');
  await sleep(700);
  const ms = await p.evaluate(() => { const on = document.querySelector('[data-testid="model-popover"] [role=tab][aria-selected="true"]'); return { c: getComputedStyle(on).color, b: getComputedStyle(on).backgroundColor }; });
  check(contrast(rgbOf(ms.c), rgbOf(ms.b)) >= 7, `[${scheme}] Model Switcher active tab contrast ${contrast(rgbOf(ms.c), rgbOf(ms.b)).toFixed(1)}:1`);
  cells.push({ label: `Model switcher · ${scheme}`, buf: await p.screenshot(), h: 640 });
  await p.keyboard.press("Escape");
  await sleep(400);
  await p.getByRole("button", { name: /Open sidebar/ }).first().click();
  await sleep(600);
  await p.getByText("Apex deck", { exact: true }).first().click();
  await p.waitForSelector('[data-testid="live-preview-card"]', { timeout: 15000 });
  await p.waitForSelector('[data-testid="pptx-card"]', { timeout: 15000 });
  await sleep(1500);
  check(await p.locator('[data-testid="pptx-card"] button:not([disabled])').count() === 1, `[${scheme}] .PPTX card builds a downloadable deck`);
  const dl = p.waitForEvent("download", { timeout: 10000 });
  await p.getByRole("button", { name: /Download \.PPTX/ }).click();
  const d = await dl;
  check(/\.pptx$/i.test(d.suggestedFilename()), `[${scheme}] downloaded ${d.suggestedFilename()}`);
  await p.getByRole("button", { name: "Open Preview" }).click();
  await p.waitForSelector('[data-testid="localhost-address"]', { timeout: 10000 });
  await sleep(1400);
  const vb = await p.locator('[data-testid="live-preview-viewer"]').boundingBox();
  check(vb && vb.y === 0 && vb.height <= 844 + 1, `[${scheme}] preview viewer fills the screen (y=${vb?.y}, h=${vb?.height})`);
  check((await p.locator('[data-testid="localhost-address"]').innerText()).includes("localhost:3000/preview"), `[${scheme}] virtual localhost preview opens`);
  cells.push({ label: `Localhost / PPTX preview · ${scheme}`, buf: await p.screenshot(), h: 640 });
  check(p.errors.length === 0, `[${scheme}] model switcher/preview: no page errors ${p.errors.slice(0, 1)}`);
  await p.context().close();
}
await composite("04-model-switcher-and-preview.png", cells, 4);

await browser.close();
console.log(failed ? `\n${failed} CHECK(S) FAILED` : "\nALL CHECKS PASSED");
process.exit(failed ? 1 : 0);
