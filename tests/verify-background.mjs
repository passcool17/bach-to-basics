// Livelier play-screen background (Dec 30, 2026).
// Usage: node tests/verify-background.mjs [url] [--shots DIR] [--prefix before|after] [--perf]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";
import os from "node:os";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const url = args.find((a) => /^https?:/.test(a)) || "http://127.0.0.1:18872/bach-to-basics/";
const shots = opt("--shots", null);
const prefix = opt("--prefix", "after");
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + JSON.stringify(detail) : ""));
}
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const PLAY = 'button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play]';

async function open(width, height, { reducedMotion = "no-preference", lang = "fr" } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: Math.max(width, height), height: Math.min(width, height) },
    deviceScaleFactor: 2.625, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion,
  });
  await ctx.route("**/assets/index-*.js", async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    const re = /constructor\(\)\{([\w$]+)\.heroListen=this\.state\.listen,([\w$]+)\.on\(/;
    if (re.test(body)) {
      body = body.replace(re, (m, q, h) => "constructor(){window.__qa={sync:" + q + ",hero:this,bus:" + h + "};" + m.slice("constructor(){".length));
    }
    const headers = { ...res.headers() };
    delete headers["content-encoding"];
    delete headers["content-length"];
    await route.fulfill({ status: res.status(), headers, body });
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang);
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 30000 });
  await page.locator('[data-testid="start-song-picker"]').waitFor({ state: "attached", timeout: 20000 });
  const card = page.locator('[data-testid="start-song-picker"] .builtin-songs > button[data-song-id="carol-of-the-bells"]');
  await card.click({ timeout: 20000 });
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 20000 });
  await page.setViewportSize({ width, height });
  await page.addStyleTag({ content: '[data-testid="portrait-guard"]{display:none!important}' });
  await page.waitForTimeout(700);
  return { ctx, page };
}

async function startSong(page, tempo = 1) {
  if (tempo !== 1) await page.evaluate((tempo) => window.__qa?.sync.setTempoMultiplier?.(tempo), tempo);
  await page.locator(PLAY).first().click();
  await page.waitForFunction(() => window.__qa?.sync.state.status === "playing" && !window.__qa.sync.countingDown, null, { timeout: 20000, polling: 50 });
}

async function bgState(page) {
  return page.evaluate(() => {
    const el = document.querySelector("[data-testid=stage-backdrop]");
    if (!el) return null;
    const anims = el.getAnimations({ subtree: true }).map((a) => ({
      name: a.animationName || a.transitionProperty || "anim",
      state: a.playState,
    }));
    return {
      animated: el.getAttribute("data-animated"),
      intensity: Number(el.getAttribute("data-intensity") || 0),
      hits: Number(el.getAttribute("data-hits") || 0),
      sweep: Number(el.getAttribute("data-sweep") || 0),
      particles: Number(el.getAttribute("data-particles") || 0),
      anims,
      running: anims.filter((a) => a.state === "running").length,
    };
  });
}

async function laneClip(page) {
  return page.evaluate(() => {
    const kb = document.querySelector("[data-piano-keyboard]")?.getBoundingClientRect();
    const top = 64;
    const bottom = kb ? kb.top : window.innerHeight * 0.6;
    return { x: Math.round(window.innerWidth * 0.2), y: top, width: Math.round(window.innerWidth * 0.6), height: Math.max(40, Math.round(bottom - top)) };
  });
}

async function decodeDiff(page, a, b) {
  return page.evaluate(async ({ a, b }) => {
    const load = async (data) => {
      const blob = new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: "image/png" });
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext("2d");
      g.drawImage(bmp, 0, 0);
      return { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
    };
    const da = await load(a), db = await load(b);
    let sum = 0, n = 0;
    const len = Math.min(da.data.length, db.data.length);
    for (let i = 0; i < len; i += 16) {
      sum += Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
      n++;
    }
    return +(sum / Math.max(1, n)).toFixed(2);
  }, { a, b });
}

async function frameDiff(page) {
  await page.evaluate(() => {
    for (const c of document.querySelectorAll("canvas")) {
      if (!c.closest("[data-piano-keyboard]")) c.style.visibility = "hidden";
    }
  });
  const clip = await laneClip(page);
  const a = await page.screenshot({ scale: "css", clip });
  await page.waitForTimeout(900);
  const b = await page.screenshot({ scale: "css", clip });
  await page.evaluate(() => {
    for (const c of document.querySelectorAll("canvas")) c.style.visibility = "";
  });
  return decodeDiff(page, a.toString("base64"), b.toString("base64"));
}

async function laneContrast(page) {
  await page.evaluate(() => {
    for (const c of document.querySelectorAll("canvas")) {
      if (c.closest("[data-piano-keyboard]")) continue;
      const r = c.getBoundingClientRect();
      if (r.height > 80 && r.top < window.innerHeight * 0.75) c.style.visibility = "hidden";
    }
  });
  await page.waitForTimeout(60);
  const clip = await laneClip(page);
  const png = await page.screenshot({ scale: "css", clip });
  await page.evaluate(() => {
    for (const c of document.querySelectorAll("canvas")) c.style.visibility = "";
  });
  return page.evaluate(async (data) => {
    const blob = new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: "image/png" });
    const bmp = await createImageBitmap(blob);
    const c = document.createElement("canvas");
    c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext("2d");
    g.drawImage(bmp, 0, 0);
    const img = g.getImageData(0, 0, c.width, c.height).data;
    const lum = [];
    for (let i = 0; i < img.length; i += 4) lum.push(0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2]);
    lum.sort((a, b) => a - b);
    const q = (p) => lum[Math.min(lum.length - 1, Math.floor((lum.length - 1) * p))];
    return { p05: +q(0.05).toFixed(1), p95: +q(0.95).toFixed(1), spread: +(q(0.95) - q(0.05)).toFixed(1), samples: lum.length };
  }, png.toString("base64"));
}

async function playHits(page, count) {
  return page.evaluate(async (count) => {
    const { sync, hero } = window.__qa;
    let hits = 0;
    const start = performance.now();
    const done = new Set();
    while (hits < count && performance.now() - start < 22000) {
      if (sync.state.status === "playing" && !sync.countingDown) {
        const now = sync.clock.currentSeconds;
        for (const t of hero.targets) {
          if (done.has(t) || t.hit || now + 0.01 < t.start) continue;
          done.add(t);
          sync.onMidiInput(t.midi, 90);
          hits++;
          if (hits >= count) break;
        }
      }
      await new Promise((r) => setTimeout(r, 6));
    }
    return { hits, scoreHits: hero.state.hits, streak: hero.state.streak, multiplier: hero.state.multiplier, grades: hero.state.grades };
  }, count);
}

try {
  if (!args.includes("--perf-only")) {
    const { ctx, page } = await open(915, 412);
    await startSong(page, 0.3);
    const startBg = await bgState(page);
    const hits = await playHits(page, 12);
    await page.waitForTimeout(250);
    const afterHits = await bgState(page);
    check("915x412: background reacts to hits", !!afterHits && afterHits.hits > 0 && afterHits.particles > 0, { hits, state: afterHits });

    const more = await playHits(page, 28);
    await page.waitForTimeout(250);
    const combo = await bgState(page);
    check("915x412: intensity rises with combo and sweep on perfect streaks",
      !!combo && combo.intensity > (startBg?.intensity ?? 0) + 0.05 && combo.sweep > 0 && more.multiplier >= 2,
      { startBg, more, afterHits, combo });

    const beforePlay = await bgState(page);
    const diff = await frameDiff(page);
    check("915x412: background layer animates during play", !!beforePlay && beforePlay.animated === "true" && diff > 0.15, { state: beforePlay, diff });
    if (shots) await page.screenshot({ path: shots + "/" + prefix + "-mid-915x412.png" });

    const contrast = await laneContrast(page);
    check("915x412: lane background contrast stays low", contrast.spread <= 80, contrast);

    await page.evaluate(() => document.querySelector("[data-testid=hero-results]")?.remove());
    await page.getByRole("button", { name: /Ouvrir les réglages|Open settings/ }).first().click();
    const toggle = page.getByRole("switch", { name: /Arrière-plan animé|Animated background/ });
    const hasToggle = (await toggle.count()) > 0;
    const label = hasToggle ? await toggle.getAttribute("aria-label") : null;
    const onByDefault = hasToggle ? (await toggle.getAttribute("aria-checked")) === "true" : false;
    check("Settings: Animated background toggle exists, on by default, French label", hasToggle && onByDefault && label === "Arrière-plan animé",
      { hasToggle, onByDefault, label });
    if (hasToggle) {
      await toggle.click();
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }
    const off = await bgState(page);
    const offDiff = await frameDiff(page);
    check("toggle off: background is static", !!off && off.animated === "false" && off.running === 0 && offDiff < 1.2, { off, offDiff });
    await page.reload({ waitUntil: "load" });
    const close = page.locator('[data-testid="start-song-picker-close"]');
    await close.waitFor({ state: "attached", timeout: 20000 });
    await close.evaluate((el) => el.click());
    if (!(await page.locator("[data-testid=hero-hud]").count())) {
      const again = page.locator('.builtin-songs > button[data-song-id="carol-of-the-bells"]');
      if (await again.count()) await again.click({ timeout: 20000 });
    }
    await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 20000 });
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: /Ouvrir les réglages|Open settings/ }).first().click();
    const again = page.getByRole("switch", { name: /Arrière-plan animé|Animated background/ });
    const persisted = (await again.count()) > 0 && (await again.getAttribute("aria-checked")) === "false";
    const stored = await page.evaluate(() => localStorage.getItem("b2b-settings"));
    check("toggle off persists after reload", persisted && !!stored && stored.includes('"animatedBackground":false'),
      { persisted });
    check("915x412: no console errors", page.errors.length === 0, page.errors);
    await ctx.close();

    const portrait = await open(412, 915);
    await startSong(portrait.page);
    await portrait.page.waitForTimeout(700);
    if (shots) await portrait.page.screenshot({ path: shots + "/" + prefix + "-mid-412x915.png" });
    const pState = await bgState(portrait.page);
    const pContrast = await laneContrast(portrait.page);
    check("412x915: animated background present and lane contrast stays low",
      !!pState && pState.animated === "true" && pContrast.spread <= 80, { pState, pContrast });
    check("412x915: no console errors", portrait.page.errors.length === 0, portrait.page.errors);
    await portrait.ctx.close();

    const reduced = await open(915, 412, { reducedMotion: "reduce" });
    await startSong(reduced.page);
    await reduced.page.waitForTimeout(400);
    const rState = await bgState(reduced.page);
    const rDiff = await frameDiff(reduced.page);
    check("reduced motion: background is static", !!rState && rState.running === 0 && rDiff < 1.2, { rState, rDiff });
    check("reduced motion: no console errors", reduced.page.errors.length === 0, reduced.page.errors);
    await reduced.ctx.close();

    const en = await open(915, 412, { lang: "en" });
    await en.page.getByRole("button", { name: /Open settings|Ouvrir les réglages/ }).first().click();
    const enToggle = en.page.getByRole("switch", { name: /Animated background|Arrière-plan animé/ });
    const enLabel = (await enToggle.count()) ? await enToggle.getAttribute("aria-label") : null;
    check("EN: toggle label is Animated background", enLabel === "Animated background", { enLabel });
    await en.ctx.close();
  }

  if (args.includes("--perf") || args.includes("--perf-only")) {
    for (const throttle of [1, 4]) {
      const { ctx, page } = await open(915, 412);
      const cdp = await ctx.newCDPSession(page);
      if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
      await startSong(page);
      const result = await page.evaluate(() => new Promise((resolve) => {
        const frames = [];
        let start = 0, last = 0;
        const f = (t) => {
          if (!start) { start = last = t; requestAnimationFrame(f); return; }
          frames.push(t - last); last = t;
          if (t - start < 6000) requestAnimationFrame(f);
          else {
            const s = [...frames].sort((a, b) => a - b);
            resolve({
              fps: +(frames.length * 1000 / (t - start)).toFixed(1),
              median: +s[Math.floor(s.length / 2)].toFixed(1),
              p90: +s[Math.floor(s.length * 0.9)].toFixed(1),
            });
          }
        };
        requestAnimationFrame(f);
      }));
      console.log("PERF " + JSON.stringify({ prefix, throttle, dpr: 2.625, ...result, load: +os.loadavg()[0].toFixed(1), errors: page.errors }));
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }).catch(() => {});
      await ctx.close();
    }
  }
} catch (e) {
  check("test completed", false, String(e.stack || e));
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
