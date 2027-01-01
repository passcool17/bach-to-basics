// Service worker updates: after a deploy, the new build shows within one reload (or one automatic reload),
// never a blank page, no 404, and the cached index.html matches the new bundle. Offline reload still works.
// Usage: node tests/verify-sw-update.mjs <fromDir> <toDir> [--saved] [--library] [--stale-index] [--shots DIR] [--label NAME]
//   --saved       open #51 from the song picker before the update
//   --library     save #51 into the library and open it from there before the update
//   --stale-index right after the swap, index.html is still the old one (stale CDN), sw.js and assets are new
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--shots", "--label"].includes(args[i - 1])));
const [fromDir, toDir] = positional.map((d) => path.resolve(d));
if (!fromDir || !toDir) {
  console.log("usage: node tests/verify-sw-update.mjs <fromDir> <toDir> [--saved] [--library] [--stale-index] [--shots DIR] [--label NAME]");
  process.exit(2);
}
const label = opt("--label") || path.basename(fromDir) + "-to-" + path.basename(toDir);
const shots = opt("--shots");
if (shots) fs.mkdirSync(shots, { recursive: true });
const types = { js: "application/javascript", html: "text/html", css: "text/css", webmanifest: "application/manifest+json", png: "image/png", ogg: "audio/ogg", m4a: "audio/mp4", mp3: "audio/mpeg", json: "application/json", woff2: "font/woff2", svg: "image/svg+xml", mid: "audio/midi", musicxml: "application/xml", txt: "text/plain" };

let phase = "from";
const stale = flag("--stale-index");
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = p.startsWith("/bach-to-basics/") ? p.slice("/bach-to-basics/".length) : null;
  if (f === "") f = "index.html";
  let root = phase === "from" ? fromDir : toDir;
  if (phase === "to" && stale && f === "index.html") root = fromDir;
  const file = f && path.join(root, f);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": types[f.split(".").pop()] || "application/octet-stream", "cache-control": "max-age=600" });
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = "http://127.0.0.1:" + server.address().port + "/bach-to-basics/";
const bundleOf = (dir) => fs.readFileSync(path.join(dir, "index.html"), "utf8").match(/assets\/(index-[^"]+\.js)/)?.[1];
const oldBundle = bundleOf(fromDir);
const newBundle = bundleOf(toDir);

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log((ok ? "PASS " : "FAIL ") + label + " " + name + (detail ? " — " + detail : ""));
};
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1340, height: 800 }, serviceWorkers: "allow" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  let errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  page.on("response", (r) => { if (r.status() >= 400) errors.push("HTTP " + r.status() + " " + r.url().replace(BASE, "")); });

  const state = async () => page.evaluate(async () => {
    const idx = [];
    for (const n of await caches.keys()) {
      const c = await caches.open(n);
      for (const k of await c.keys()) {
        if (k.url.includes("index.html")) {
          const t = await (await c.match(k)).text();
          idx.push(t.match(/assets\/(index-[^"]+\.js)/)?.[1] ?? "?");
        }
      }
    }
    const cachesAll = await caches.keys();
    let songs = 0, samples = 0;
    for (const n of cachesAll) for (const k of await (await caches.open(n)).keys()) {
      if (k.url.includes("/songs/")) songs++;
      if (k.url.includes("/piano-samples/")) samples++;
    }
    return {
      bundle: document.querySelector("script[type=module][src]")?.getAttribute("src")?.split("/").pop() ?? null,
      text: document.body.innerText.trim().length,
      idx,
      songs,
      samples,
      title: document.querySelector("[data-testid=song-menu-button]")?.innerText?.trim() ?? null,
      controlled: !!navigator.serviceWorker.controller,
    };
  });
  const shot = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, label + "-" + name + ".png") }); };

  await page.goto(BASE + "?lang=fr", { waitUntil: "load" });
  await page.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 20000))]));
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(2000);
  const pickerSong = page.locator('[data-testid="start-song-picker"] [data-song-id="eternia"]');
  if (flag("--saved") || flag("--library")) {
    await pickerSong.click();
    await page.waitForTimeout(1500);
    const ok = page.locator("[data-testid=pss-recommend-ok]");
    if (await ok.count()) await ok.click();
    await page.waitForTimeout(1500);
  }
  if (flag("--library")) {
    await page.evaluate(() => {
      const k = "b2b-settings";
      const v = JSON.parse(localStorage.getItem(k) || '{"version":1,"settings":{}}');
      v.settings.advancedControls = true;
      localStorage.setItem(k, JSON.stringify(v));
    });
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(2500);
    const close = page.locator('[data-testid="start-song-picker-close"]');
    if (await close.count()) await close.click();
    await page.waitForTimeout(800);
    // Eternia is now in the library: open it again from the library card.
    await page.locator("[data-testid=mode-library]").evaluate((b) => b.click());
    await page.waitForTimeout(1200);
    const card = page.locator('[data-testid="song-card"]').first();
    const open = card.getByRole("button", { name: /Ouvrir|Open/ });
    if (await open.count()) await open.first().click();
    else await card.click();
    await page.waitForTimeout(2000);
    const ok2 = page.locator("[data-testid=pss-recommend-ok]");
    if (await ok2.count()) await ok2.click();
    await page.waitForTimeout(1000);
  }
  const before = await state();
  check("installed old build", before.bundle === oldBundle && before.controlled, JSON.stringify({ bundle: before.bundle, title: before.title }));
  await shot("before");

  phase = "to";
  errors = [];
  // No forced registration.update(): only what the browser and the page do on reload.
  let current = null;
  let reloads = 0;
  let autoReloads = 0;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) autoReloads++; });
  await page.reload({ waitUntil: "load" }).catch(() => undefined);
  reloads = 1;
  const deadline = Date.now() + 40000;
  while (Date.now() < deadline) {
    await page.waitForTimeout(2000);
    try { current = await state(); } catch { continue; }
    if (current.bundle === newBundle && current.text > 200) break;
  }
  current = current ?? (await state());
  if (stale) {
    const stuck = current;
    check("stale index.html: no blank page meanwhile", stuck.text > 200, "bundle " + stuck.bundle + ", text " + stuck.text);
    phase = "fresh";
    const freshDeadline = Date.now() + 45000;
    await page.reload({ waitUntil: "load" }).catch(() => undefined);
    while (Date.now() < freshDeadline) {
      await page.waitForTimeout(2000);
      try { current = await state(); } catch { continue; }
      if (current.bundle === newBundle && current.text > 200) break;
    }
  }
  await shot("after");
  const notFound = errors.filter((e) => e.startsWith("HTTP 404"));
  check("new bundle after 1 reload (or its automatic reload)", reloads <= 1 && current.bundle === newBundle, "manual reloads " + reloads + ", navigations " + autoReloads + ", bundle " + current.bundle + ", expected " + newBundle);
  check("no blank page", current.text > 200, "text length " + current.text);
  check("no 404", notFound.length === 0, notFound.join(" | "));
  check("cached index.html matches new bundle", current.idx.length > 0 && current.idx.every((b) => b === newBundle), JSON.stringify(current.idx));
  check("song kept", !(flag("--saved") || flag("--library")) || /1\.\s*Eternia/.test(current.title || ""), String(current.title));
  check("songs still precached", current.songs > 0, current.songs + " song files");

  // Offline reload after the update.
  await page.waitForTimeout(3000);
  await ctx.setOffline(true);
  errors = [];
  await page.reload({ waitUntil: "load" }).catch(() => undefined);
  await page.waitForTimeout(5000);
  const off = await state();
  await shot("offline");
  check("offline reload shows the new build", off.bundle === newBundle && off.text > 200, "bundle " + off.bundle + ", text " + off.text);
  check("offline reload no 404", errors.filter((e) => e.startsWith("HTTP 404")).length === 0, errors.join(" | "));
  console.log("INFO " + label + " piano samples cached: " + off.samples);
  await ctx.setOffline(false);
  await ctx.close();
} catch (e) {
  check("run", false, String(e).slice(0, 300));
} finally {
  clearTimeout(guard);
  await browser.close();
  server.close();
}
console.log(failed ? "RESULT FAIL " + failed : "RESULT PASS");
process.exit(failed ? 1 : 0);
