import { chromium } from "playwright";
const VPS = [["mobile-390x844", 390, 844, true], ["mobile-412x915", 412, 915, true], ["desktop-1440x900", 1440, 900, false]];
const b = await chromium.launch();
let fail = 0;
const overlap = () => {
  // interactive elements inside the open dialog must not overlap each other or overflow horizontally
  const root = document.querySelector('[role="dialog"]') || document.body;
  const els = [...root.querySelectorAll("button,input,a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; });
  const rects = els.map((e) => [e, e.getBoundingClientRect()]);
  const bad = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const [a, A] = rects[i], [c, C] = rects[j];
    if (a.contains(c) || c.contains(a)) continue;
    const w = Math.min(A.right, C.right) - Math.max(A.left, C.left), h = Math.min(A.bottom, C.bottom) - Math.max(A.top, C.top);
    if (w > 2 && h > 2) bad.push((a.getAttribute("aria-label") || a.textContent || a.tagName).slice(0, 24) + " x " + (c.getAttribute("aria-label") || c.textContent || c.tagName).slice(0, 24) + " @" + Math.round(A.top) + "," + Math.round(C.top) + " vis=" + (A.top < innerHeight && C.top < innerHeight));
  }
  const hs = document.documentElement.scrollWidth > window.innerWidth + 1;
  return { bad, hs, n: els.length };
};
for (const [name, w, h, mobile] of VPS) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("crash", () => console.log(name, "PAGE CRASH")); p.on("close", () => console.log(name, "page closed"));
  await p.goto("http://localhost:4173/", { waitUntil: "networkidle" });
  let r = await p.evaluate(overlap); console.log(name, "landing hscroll:", r.hs);
  if (r.hs) fail++;
  const adminLink = await p.locator('a[href*="admin"]').count(); console.log(name, "admin links on landing:", adminLink); if (adminLink) fail++;
  await p.screenshot({ path: `docs/qa/v190/${name}-landing.png` });
  await p.goto("http://localhost:4173/app/", { waitUntil: "networkidle" });
  await p.waitForTimeout(600);
  const skip = p.getByText("Skip", { exact: true }); if (await skip.count()) { await skip.first().click(); await p.waitForTimeout(700); }
  await p.screenshot({ path: `docs/qa/v190/${name}-app.png` });
  const pill = p.getByRole("button", { name: /Switch model/ });
  if (!(await pill.count())) { console.log(name, "NO PILL"); fail++; await ctx.close(); continue; }
  await pill.click(); await p.waitForTimeout(600);
  r = await p.evaluate(overlap); console.log(name, "picker-ondevice", JSON.stringify(r)); if (r.bad.length || r.hs) fail++;
  await p.screenshot({ path: `docs/qa/v190/${name}-picker-ondevice.png` });
  await p.getByTestId("tab-cloud").click(); await p.waitForTimeout(400);
  await p.getByTestId("tab-custom").click(); await p.waitForTimeout(400);
  await p.getByTestId("custom-url").fill("https://api.example.com/v1");
  await p.getByTestId("custom-model").fill("my-model");
  const box = await p.getByTestId("custom-key").boundingBox();
  r = await p.evaluate(overlap); console.log(name, "picker-custom", JSON.stringify(r), "keyField top", Math.round(box.y), "bottom", Math.round(box.y + box.height), "vh", h); if (r.bad.length || r.hs) fail++;
  await p.screenshot({ path: `docs/qa/v190/${name}-picker-custom.png` });
  await p.getByTestId("custom-save").click(); await p.waitForTimeout(600);
  const stored = await p.evaluate(() => localStorage.getItem("apex.byok.custom.v1")); console.log(name, "stored", stored);
  if (!stored) fail++;
  console.log(name, "pageerrors", errs.length, errs.slice(0, 2));
  await ctx.close();
}
await b.close();
console.log(fail ? `FAIL(${fail})` : "ALL PASS");
process.exit(fail ? 1 : 0);
