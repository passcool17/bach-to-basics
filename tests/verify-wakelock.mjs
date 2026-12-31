// Screen Wake Lock: stubbed lifecycle checks, plus a real sentinel in Chrome.
// Usage: node tests/verify-wakelock.mjs <url> [--shots DIR] [--prefix NAME] [--real-only|--live]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const input = args.find((a) => a.startsWith("http"));
if (!input) {
  console.log("usage: node tests/verify-wakelock.mjs <url> [--shots DIR] [--prefix NAME] [--real-only|--live]");
  process.exit(2);
}
const base = input.endsWith("/") ? input : input + "/";
const shots = option("--shots");
const prefix = option("--prefix") || "after";
if (shots) mkdirSync(shots, { recursive: true });

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
};
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 170000);

function stub(mode) {
  const s = { mode, requests: 0, releases: 0, active: [], last: null, gesture: false };
  window.__wake = s;
  window.__visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => window.__visibility });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => window.__visibility === "hidden" });
  window.__setVisibility = (v) => { window.__visibility = v; document.dispatchEvent(new Event("visibilitychange")); };
  if (mode === "unsupported") {
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: undefined });
    return;
  }
  window.addEventListener("keydown", () => { s.gesture = true; }, { capture: true });
  window.addEventListener("pointerdown", () => { s.gesture = true; }, { capture: true });
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: {
      request: async (type) => {
        s.requests++;
        if (type !== "screen") throw new TypeError("unexpected wake lock type " + type);
        if (s.mode === "denied") throw new DOMException("Denied", "NotAllowedError");
        if (s.mode === "gesture" && !s.gesture) throw new DOMException("No user gesture", "NotAllowedError");
        if (window.__visibility === "hidden") throw new DOMException("Hidden", "NotAllowedError");
        const lock = new EventTarget();
        lock.released = false;
        lock.type = "screen";
        lock.release = async () => {
          if (lock.released) return;
          lock.released = true;
          s.releases++;
          s.active = s.active.filter((l) => l !== lock);
          lock.dispatchEvent(new Event("release"));
        };
        s.active.push(lock);
        s.last = lock;
        return lock;
      },
    },
  });
  window.__systemRelease = () => s.last?.release();
}

async function open(mode, width = 1340, height = 800, lang = "fr") {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block" });
  if (mode !== "real") await ctx.addInitScript(stub, mode);
  else {
    await ctx.addInitScript(() => {
      window.__realLocks = [];
      const wl = navigator.wakeLock;
      if (wl && wl.request) {
        const original = wl.request.bind(wl);
        wl.request = async (type) => {
          const lock = await original(type);
          window.__realLocks.push(lock);
          return lock;
        };
      }
    });
  }
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const logs = [];
  page.on("console", (m) => {
    const t = m.text();
    if (t.includes("Service Worker registration blocked by Playwright")) return;
    if (mode !== "real" && (m.type() === "error" || m.type() === "warning") && /wake|lock/i.test(t)) logs.push(m.type() + ": " + t);
    else if (m.type() === "error") logs.push("error: " + t);
  });
  page.on("pageerror", (e) => logs.push("pageerror: " + String(e)));
  await page.goto(base + "?lang=" + lang, { waitUntil: "load" });
  await page.locator('[data-testid="start-song-picker"]').waitFor({ state: "visible" });
  await page.waitForTimeout(500);
  return { ctx, page, logs };
}

const state = (page) => page.evaluate(() => {
  const s = window.__wake;
  return s ? { requests: s.requests, releases: s.releases, active: s.active.length } : null;
});
const waitFor = async (page, fn) => {
  await page.waitForFunction(fn, null, { timeout: 3000 }).catch(() => undefined);
  return state(page);
};

async function settings(page) {
  const close = page.locator('[data-testid="start-song-picker-close"]');
  if (await close.isVisible()) await close.click();
  await page.locator('button[aria-label="Ouvrir les réglages"], button[aria-label="Open settings"]').first().click();
  return page.getByRole("switch", { name: /^(Garder l'écran allumé|Keep screen on)$/ });
}

async function run(name, mode, fn, width, height, lang) {
  let o;
  try {
    o = await open(mode, width, height, lang);
    await fn(o);
  } catch (e) {
    check(name, false, String(e).split("\n")[0]);
  } finally {
    if (o) await o.ctx.close();
  }
}

try {
  if (!args.includes("--real-only") && !args.includes("--live")) {
    await run("lifecycle", "normal", async ({ page, logs }) => {
      let s = await waitFor(page, () => window.__wake.active.length === 1);
      check("acquire on load", s.active === 1 && s.requests === 1, JSON.stringify(s));

      await page.evaluate(() => window.__setVisibility("hidden"));
      s = await waitFor(page, () => window.__wake.active.length === 0);
      check("release when hidden", s.active === 0 && s.releases === 1, JSON.stringify(s));
      await page.waitForTimeout(300);
      s = await state(page);
      check("no request while hidden", s.active === 0 && s.requests === 1, JSON.stringify(s));

      await page.evaluate(() => window.__setVisibility("visible"));
      s = await waitFor(page, () => window.__wake.active.length === 1);
      check("re-acquire when visible", s.active === 1 && s.requests === 2, JSON.stringify(s));

      await page.evaluate(() => window.__systemRelease());
      s = await waitFor(page, () => window.__wake.active.length === 1 && window.__wake.requests === 3);
      check("re-acquire after system release", s.active === 1 && s.requests === 3, JSON.stringify(s));

      await page.evaluate(() => window.__setVisibility("visible"));
      await page.waitForTimeout(200);
      s = await state(page);
      check("no duplicate lock", s.active === 1 && s.requests === 3, JSON.stringify(s));

      const toggle = await settings(page);
      check("settings toggle on by default", (await toggle.getAttribute("aria-checked")) === "true");
      if (shots) await page.waitForTimeout(600);
      if (shots) await page.screenshot({ path: shots + "/" + prefix + "-settings-on.png" });
      await toggle.click();
      s = await waitFor(page, () => window.__wake.active.length === 0);
      const saved = await page.evaluate(() => localStorage.getItem("b2b-keep-screen-on"));
      check("does not write Black's storage key", (await page.evaluate(() => localStorage.getItem("ph37b-keep-screen-on"))) === null);
      check("toggle off releases and saves", s.active === 0 && (await toggle.getAttribute("aria-checked")) === "false" && saved === "0",
        JSON.stringify({ ...s, saved }));
      if (shots) await page.waitForTimeout(600);
      if (shots) await page.screenshot({ path: shots + "/" + prefix + "-settings-off.png" });

      await page.evaluate(() => { window.__setVisibility("hidden"); window.__setVisibility("visible"); });
      await page.keyboard.press("Shift");
      await page.waitForTimeout(300);
      s = await state(page);
      check("stays released while off", s.active === 0, JSON.stringify(s));

      await page.reload({ waitUntil: "load" });
      await page.locator('[data-testid="start-song-picker"]').waitFor({ state: "visible" });
      await page.waitForTimeout(500);
      s = await state(page);
      check("off persists after reload", s.requests === 0 && s.active === 0, JSON.stringify(s));

      const again = await settings(page);
      check("settings show saved off state", (await again.getAttribute("aria-checked")) === "false");
      await again.click();
      s = await waitFor(page, () => window.__wake.active.length === 1);
      check("toggle on acquires again", s.active === 1 && (await page.evaluate(() => localStorage.getItem("b2b-keep-screen-on"))) === "1", JSON.stringify(s));
      check("lifecycle: 0 console errors", logs.length === 0, logs.join(" | "));
    });

    for (const gesture of ["pointerdown", "keydown"]) {
      await run("fallback " + gesture, "gesture", async ({ page, logs }) => {
        let s = await state(page);
        const initial = s.requests;
        if (gesture === "pointerdown") await page.locator('[data-testid="start-song-picker"]').dispatchEvent("pointerdown");
        else await page.keyboard.press("Shift");
        s = await waitFor(page, () => window.__wake.active.length === 1);
        check("retry on first " + gesture, initial === 1 && s.requests === 2 && s.active === 1, JSON.stringify({ initial, ...s }));
        check("fallback " + gesture + ": 0 console errors", logs.length === 0, logs.join(" | "));
      });
    }

    for (const mode of ["unsupported", "denied"]) {
      await run(mode, mode, async ({ page, logs }) => {
        await page.keyboard.press("Shift");
        await page.mouse.click(5, 5);
        await page.evaluate(() => { window.__setVisibility("hidden"); window.__setVisibility("visible"); });
        const toggle = await settings(page);
        await toggle.click();
        await toggle.click();
        await page.waitForTimeout(300);
        check(mode + ": 0 console errors or warnings", logs.length === 0, logs.join(" | "));
      });
    }
  }

  const sizes = args.includes("--live") ? [[1340, 800], [1920, 1080]] : [[1340, 800]];
  for (const [width, height] of sizes) {
    await run("real " + width, "real", async ({ page, logs }) => {
      await page.bringToFront();
      const got = async () => page.waitForFunction(() => window.__realLocks.some((l) => l.released === false), null, { timeout: 3000 }).then(() => true).catch(() => false);
      let ok = await got();
      if (!ok) {
        await page.keyboard.press("Shift");
        ok = await got();
      }
      const info = await page.evaluate(() => ({
        secure: window.isSecureContext,
        supported: !!navigator.wakeLock,
        locks: window.__realLocks.map((l) => ({ type: l.type, released: l.released, real: typeof WakeLockSentinel !== "undefined" && l instanceof WakeLockSentinel })),
      }));
      check(width + "x" + height + " real Chrome sentinel", ok && info.locks.some((l) => l.real && !l.released), JSON.stringify(info));
      if (args.includes("--live")) {
        const toggle = await settings(page);
        check(width + "x" + height + " live settings toggle", await toggle.isVisible());
        if (shots) await page.waitForTimeout(600);
        if (shots) await page.screenshot({ path: shots + "/live-" + width + "x" + height + ".png" });
      }
      check(width + "x" + height + " real Chrome: 0 console errors", logs.length === 0, logs.join(" | "));
    }, width, height);
  }
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(failed ? "RESULT FAIL " + failed : "RESULT PASS");
process.exit(failed ? 1 : 0);
