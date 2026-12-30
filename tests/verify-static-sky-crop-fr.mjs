// QA regressions: "Animated background" OFF + paused song => still sky;
// photo crop dialog fully translated when lang=fr.
// Usage: node tests/verify-static-sky-crop-fr.mjs <url> [--shots DIR] [--only sky|crop]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
let chromium;
for (const c of [process.env.PLAYWRIGHT_MODULE, "playwright-core", "/workspace/stage-live/node_modules/playwright-core/index.js"].filter(Boolean)) {
  try { ({ chromium } = require(c)); break; } catch { /* try next */ }
}
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const shots = opt("--shots");
const only = opt("--only");
const url = args.find((a) => /^https?:/.test(a));
if (!url || !chromium) { console.log("usage: node tests/verify-static-sky-crop-fr.mjs <url> [--shots DIR] [--only sky|crop]"); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
const check = (name, ok, detail = "") => {
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + JSON.stringify(detail) : ""));
};
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, serviceWorkers: "block", reducedMotion: "no-preference" });
await ctx.route("**/assets/index-*.js", async (route) => {
  const res = await route.fetch();
  let body = await res.text();
  const re = /constructor\(\)\{([\w$]+)\.heroListen=this\.state\.listen,([\w$]+)\.on\(/;
  if (re.test(body)) body = body.replace(re, (m) => {
    const x = re.exec(m);
    return "constructor(){window.__qa={sync:" + x[1] + ",hero:this,bus:" + x[2] + "};" + m.slice("constructor(){".length);
  });
  const headers = { ...res.headers() };
  delete headers["content-encoding"];
  delete headers["content-length"];
  await route.fulfill({ status: res.status(), headers, body });
});
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
page.on("pageerror", (e) => errors.push("pageerror " + String(e).slice(0, 200)));
const home = async () => {
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=fr", { waitUntil: "load" });
  const close = page.locator('[data-testid="start-song-picker-close"]');
  await close.waitFor({ state: "attached" });
  await close.evaluate((e) => e.click());
  await page.locator('input[type="file"]:not([accept=".json,application/json"])').first().waitFor({ state: "attached" });
};
async function diff(a, b) {
  return page.evaluate(async ({ a, b }) => {
    const load = async (data) => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: "image/png" }));
      const c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext("2d");
      g.drawImage(bmp, 0, 0);
      return g.getImageData(0, 0, c.width, c.height).data;
    };
    const x = await load(a), y = await load(b);
    if (x.length !== y.length) return 100;
    let changed = 0, n = 0;
    for (let i = 0; i < x.length; i += 16) {
      n++;
      if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 3) changed++;
    }
    return +(100 * changed / n).toFixed(2);
  }, { a: a.toString("base64"), b: b.toString("base64") });
}

async function measure(ms = 4000) {
  const capture = async () => {
    const sky = await page.locator('[data-testid="sky-backdrop"]').evaluate((c) => c.toDataURL("image/png").split(",")[1]);
    const clip = await page.evaluate(() => {
      const kb = document.querySelector("[data-piano-keyboard]")?.getBoundingClientRect();
      const top = 70;
      return { x: Math.round(innerWidth * 0.45), y: top, width: Math.round(innerWidth * 0.4), height: Math.max(40, Math.round((kb ? kb.top : innerHeight * 0.6) - top - 8)) };
    });
    const screen = await page.screenshot({ scale: "css", clip });
    return { sky: Buffer.from(sky, "base64"), screen };
  };
  const a = await capture();
  await page.waitForTimeout(ms);
  const b = await capture();
  return { screenChangedPct: await diff(a.screen, b.screen), skyChangedPct: await diff(a.sky, b.sky) };
}

async function setAnimated(on) {
  await page.locator('[aria-label="Open settings"], [aria-label="Ouvrir les réglages"]').first().evaluate((e) => e.click());
  const t = page.locator('[aria-label="Animated background"], [aria-label="Arrière-plan animé"]').first();
  await t.waitFor({ state: "attached" });
  const stageOn = await page.evaluate(() => {
    const el = document.querySelector("[data-testid=stage-backdrop]");
    return el ? !el.classList.contains("is-off") : JSON.parse(localStorage.getItem("b2b-settings") || "{}").settings?.animatedBackground !== false;
  });
  if (stageOn !== on) await t.evaluate((e) => e.click());
  await page.waitForTimeout(300);
  await page.locator('[aria-label="Close settings"], [aria-label="Fermer les réglages"]').first().evaluate((e) => e.click());
  await page.waitForTimeout(1000);
}

const FRENCH = new Set([
  "Sélectionne la musique à lire",
  "Encadre le morceau voulu. Sans les autres exercices, titres et textes, c'est plus lisible.",
  "Annuler",
  "Utiliser toute l'image",
  "Lire la sélection",
  "Recadrage…",
  "Impossible de recadrer l'image.",
]);
async function scanCrop(label) {
  const d = page.locator('[data-testid="scan-crop"]');
  const strings = await d.evaluate((el) => {
    const out = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentElement;
      if (n.textContent.trim() && p && p.getClientRects().length && getComputedStyle(p).visibility !== "hidden") out.push(n.textContent.trim());
    }
    for (const e of [el, ...el.querySelectorAll("*")])
      for (const a of ["aria-label", "title", "alt", "placeholder"]) if (e.getAttribute(a)) out.push(e.getAttribute(a));
    return [...new Set(out)];
  });
  const lang = await page.evaluate(() => document.documentElement.lang);
  const untranslated = strings.filter((s) => !FRENCH.has(s));
  check("crop dialog lang=fr: no English text (" + label + ")", lang === "fr" && strings.length > 0 && untranslated.length === 0, { lang, strings, untranslated });
  return strings;
}

try {
  if (only !== "sky") {
    await home();
    const png = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 600; c.height = 300;
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, 600, 300);
      g.fillStyle = "#222";
      for (let i = 0; i < 5; i++) g.fillRect(40, 110 + i * 14, 520, 2);
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(90 + i * 80, 160 - (i % 3) * 14, 8, 0, Math.PI * 2); g.fill(); }
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.locator('input[type="file"]:not([accept=".json,application/json"])').first().setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    const d = page.locator('[data-testid="scan-crop"]');
    await d.waitFor({ state: "visible" });
    await page.waitForTimeout(500);
    await scanCrop("initial");
    if (shots) await page.screenshot({ path: shots + "/crop-dialog-fr-915x412.png" });

    // Select a part, then hold the encoding to inspect the busy label and the error text.
    const area = await page.locator('[data-testid="scan-crop-area"]').boundingBox();
    await page.mouse.move(area.x + area.width * 0.15, area.y + area.height * 0.2);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5, { steps: 4 });
    await page.mouse.move(area.x + area.width * 0.8, area.y + area.height * 0.8, { steps: 4 });
    await page.mouse.up();
    await page.evaluate(() => {
      HTMLCanvasElement.prototype.toBlob = function (cb) { window.__endCrop = () => cb(null); };
    });
    await d.locator("button").last().click();
    await page.waitForTimeout(300);
    const busy = await scanCrop("cropping");
    check("busy crop state reached", !busy.includes("Lire la sélection") && !busy.includes("Read selection"), busy);
    await page.evaluate(() => window.__endCrop?.());
    await page.waitForTimeout(300);
    await scanCrop("error");
  }
} catch (e) {
  check("crop run completed", false, String(e).split("\n")[0]);
}
try {
  if (only !== "crop") {
    await home();
    const card = page.locator('.builtin-songs > button[data-song-id="frere-jacques"], .builtin-songs > button[data-song-id="carol-of-the-bells"]').first();
    if (await card.count() || await card.waitFor({ state: "attached", timeout: 10000 }).then(() => true, () => false)) await card.evaluate((e) => e.click());
    await page.locator('[data-testid="sky-backdrop"]').waitFor({ state: "attached" });
    await page.waitForTimeout(1500);
    // Start the song and pause it.
    await page.locator('button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play]').first().evaluate((e) => e.click());
    await page.waitForFunction(() => window.__qa?.sync.state.status === "playing" && !window.__qa.sync.countingDown, null, { timeout: 20000, polling: 50 });
    await page.evaluate(() => window.__qa.sync.pause());
    await page.waitForTimeout(800);
    const status = await page.evaluate(() => window.__qa.sync.state.status);
    check("song is paused", status === "paused", status);

    await setAnimated(false);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("b2b-settings") || "{}").settings?.animatedBackground);
    check("animated background setting is off", stored === false, stored);

    const off = await measure();
    check("animated background OFF, paused: sky still over 4 s (915x412)", off.screenChangedPct === 0 && off.skyChangedPct === 0, off);
    if (shots) await page.screenshot({ path: shots + "/background-off-915x412.png" });

    await setAnimated(true);
    const on = await measure();
    check("animated background ON again: sky moves", on.skyChangedPct > 0, on);
  }
} catch (e) {
  check("sky run completed", false, String(e).split("\n")[0]);
}
check("0 console errors", errors.length === 0, errors);
await browser.close();
clearTimeout(guard);
console.log("RESULT " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
