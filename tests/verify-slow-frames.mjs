// Slow animation frames: timing, saved end score, and sheet title at phone size.
// Usage: node tests/verify-slow-frames.mjs [url] [--shots DIR] [--cpu4]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const si = args.indexOf("--shots");
const shots = si >= 0 ? args[si + 1] : null;
const url = args.find((a, i) => !a.startsWith("--") && (si < 0 || i !== si + 1)) || "http://127.0.0.1:18872/bach-to-basics/";
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + JSON.stringify(detail) : ""));
}
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });

async function open(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: "block" });
  await ctx.route("**/assets/index-*.js", async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    const re = /constructor\(\)\{([\w$]+)\.heroListen=this\.state\.listen,([\w$]+)\.on\(/;
    if (!re.test(body)) throw new Error("Instrumentation marker missing");
    body = body.replace(re, (m, q, h) => "constructor(){window.__qa={sync:" + q + ",hero:this,bus:" + h + "};" + m.slice("constructor(){".length));
    const headers = { ...res.headers() };
    delete headers["content-encoding"];
    delete headers["content-length"];
    await route.fulfill({ status: res.status(), headers, body });
  });
  await ctx.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const caf = window.cancelAnimationFrame.bind(window);
    let slow = false, frozen = false, next = 100000000;
    const pending = new Map();
    window.requestAnimationFrame = (cb) => {
      if (!slow) {
        // Use wrapped ids only while slow mode is on.
        return raf(cb);
      }
      const id = ++next;
      const run = () => {
        if (frozen) { pending.set(id, setTimeout(run, 500)); return; }
        pending.delete(id);
        cb(performance.now());
      };
      pending.set(id, setTimeout(run, 500));
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      if (pending.has(id)) { clearTimeout(pending.get(id)); pending.delete(id); }
      else caf(id);
    };
    window.__slow = {
      start() { slow = true; },
      freeze(on) { frozen = on; },
      stop() { slow = false; frozen = false; },
    };
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=fr", { waitUntil: "load" });
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 30000 });
  return { ctx, page };
}
async function openSong(page, id) {
  if (await page.locator("[data-testid=song-menu-button]").count()) {
    await page.locator("[data-testid=song-switcher] > button").last().click();
    await page.waitForTimeout(300);
  }
  const c = page.locator('.builtin-songs > button[data-song-id="' + id + '"]');
  await c.waitFor({ state: "attached", timeout: 20000 });
  await c.click({ timeout: 15000 });
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 20000 });
  await page.waitForTimeout(700);
}

try {
  {
    const { ctx, page } = await open(1340, 800);
    await openSong(page, "carol-of-the-bells-facile");
    const cdp = await ctx.newCDPSession(page);
    await page.locator("button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play]").first().click();
    await page.waitForFunction(() => window.__qa?.sync.state.status === "playing", null, { timeout: 20000, polling: 50 });
    if (args.includes("--cpu4")) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.evaluate(() => {
      const { sync, hero } = window.__qa;
      window.__slow.start();
      const t = window.__play = { events: [], frames: 0, ended: false, lastDisplayed: 0, frozenAt: null };
      const count = () => { t.frames++; requestAnimationFrame(count); };
      requestAnimationFrame(count);
      const press = (midi) => {
        const kb = document.querySelector("[data-piano-keyboard]");
        const box = kb.getBoundingClientRect();
        const k = JSON.parse(kb.dataset.stickers).keys.find((q) => q.midi === midi);
        const x = box.x + k.key.x + k.key.w / 2;
        const y = k.label.includes("#") ? box.y + 8 : box.y + box.height - 6;
        const c = kb.querySelector("canvas");
        const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true };
        c.dispatchEvent(new PointerEvent("pointermove", { ...o, buttons: 0, button: -1 }));
        c.dispatchEvent(new PointerEvent("pointerdown", { ...o, buttons: 1, button: 0 }));
        setTimeout(() => c.dispatchEvent(new PointerEvent("pointerup", { ...o, buttons: 0, button: 0 })), 18);
      };
      // Keys come from the on-screen keyboard mapping (transposition).
      const done = new Set();
      let started = false;
      const timer = setInterval(() => {
        if (sync.state.status === "playing") {
          started = true;
          const now = sync.clock.currentSeconds;
          for (const target of hero.targets) {
            if (done.has(target) || now < target.start) continue;
            done.add(target);
            const displayed = sync.state.currentSeconds;
            // Skip a note far too late only if a browser stall already passed it.
            press(target.midi);
            t.events.push({ start: target.start, clock: now, lag: now - displayed, hit: target.hit, grade: hero.state.lastJudge?.kind });
          }
          if (now >= sync.doc.totalDuration - 1.5 && t.frozenAt === null) {
            t.frozenAt = now;
            window.__slow.freeze(true);
          }
          t.lastDisplayed = sync.state.currentSeconds;
        } else if (started && sync.state.status === "stopped") {
          t.ended = true;
          clearInterval(timer);
          // Leave the end detection without animation frames a little longer.
          setTimeout(() => window.__slow.stop(), 300);
        }
      }, 5);
    });
    await page.waitForTimeout(8000);
    const canvas = await page.evaluate(() => [...document.querySelectorAll("canvas")].map((c) => [c.width, c.height]));
    console.log("Canvases during play:", JSON.stringify(canvas));
    await page.waitForFunction(() => window.__play.ended, null, { timeout: 90000, polling: 250 });
    await page.locator("[data-testid=hero-results]").waitFor({ timeout: 8000 }).catch(() => {});
    const data = await page.evaluate(() => {
      const t = window.__play;
      const saved = JSON.parse(localStorage.getItem("piano-hero-records") || "{}")["carol-of-the-bells-facile"] || null;
      const lagged = t.events.filter((e) => e.lag > 0.1 && e.clock - e.start < 0.09);
      return {
        tally: document.querySelector("[data-testid=hero-results]")?.innerText || null,
        saved,
        result: window.__qa.hero.state.result,
        events: t.events.length,
        hits: t.events.filter((e) => e.hit).length,
        perfect: t.events.filter((e) => e.grade === "perfect").length,
        lagged: lagged.length,
        laggedPerfect: lagged.filter((e) => e.hit && e.grade === "perfect").length,
        frames: t.frames,
        frozenAt: t.frozenAt,
        maxLagMs: Math.round(Math.max(0, ...t.events.map((e) => e.lag)) * 1000),
      };
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }).catch(() => {});
    check("1340x800: on-time presses on the continuous clock hit their notes", data.events > 0 && data.hits >= data.events * 0.9,
      { events: data.events, hits: data.hits, perfect: data.perfect, maxLagMs: data.maxLagMs });
    check("1340x800: presses are perfect even when displayed time lags", data.lagged > 0 && data.laggedPerfect >= data.lagged * 0.9,
      { lagged: data.lagged, perfect: data.laggedPerfect });
    check("1340x800: end tally shows without final animation frames", !!data.tally && !!data.result,
      { frames: data.frames, frozenAt: data.frozenAt, accuracy: data.result?.accuracy });
    check("1340x800: score is saved", !!data.saved && data.saved.score > 0, data.saved);
    if (shots) await page.screenshot({ path: shots + "/fr-slow-frames-end-1340x800.png" });
    check("1340x800: no console errors", page.errors.length === 0, page.errors);
    await ctx.close();
  }
  {
    const { ctx, page } = await open(915, 412);
    for (const id of ["carol-of-the-bells-facile", "carol-of-the-bells-intermediaire"]) {
      await openSong(page, id);
      const sheet = page.locator("[role=radio]").filter({ hasText: /^(Partition|Sheet)$/ }).first();
      if ((await sheet.getAttribute("aria-checked")) !== "true") await sheet.click();
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => {
        const texts = [...document.querySelectorAll("[data-sheet-host] text")];
        const title = texts.find((e) => e.textContent.replace(/\u00a0/g, " ").startsWith("Carol of the Bells"));
        const sw = document.querySelector("[data-testid=song-switcher]").getBoundingClientRect();
        if (!title) return null;
        const r = title.getBoundingClientRect();
        const overlap = r.right > sw.left && r.left < sw.right && r.bottom > sw.top && r.top < sw.bottom;
        return { title: title.textContent, left: r.left, right: r.right, selectorLeft: sw.left, overlap };
      });
      check("915x412 FR: sheet title clear of selector, " + id, !!m && !m.overlap && m.left >= 0, m);
      if (shots) await page.screenshot({ path: shots + "/fr-sheet-" + id + "-915x412.png" });
    }
    check("915x412: no console errors", page.errors.length === 0, page.errors);
    await ctx.close();
  }
} catch (e) {
  check("test completed", false, String(e.stack || e));
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
