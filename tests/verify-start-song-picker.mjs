// Every launch opens the song picker (Chansons): first visit, reload, installed PWA start_url.
// Closing it shows the play view; MIDI auto-select keeps working underneath.
// Usage: node tests/verify-start-song-picker.mjs <url> [--shots DIR]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const si = args.indexOf("--shots");
const shots = si >= 0 ? args[si + 1] : null;
const url = args.find((a, i) => !a.startsWith("--") && (si < 0 || i !== si + 1));
if (!url) { console.log("usage: node tests/verify-start-song-picker.mjs <url> [--shots DIR]"); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + detail : "")); };
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 170000);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });

function fakeMidi() {
  const mk = (id, name) => ({ id, name, manufacturer: "", version: "", type: "input", state: "connected", connection: "closed",
    onmidimessage: null, onstatechange: null, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    open: async () => {}, close: async () => {} });
  const inputs = new Map([["t0", mk("t0", "Midi Through Port-0")], ["k1", mk("k1", "Digital Keyboard MIDI 1")]]);
  const access = { inputs, outputs: new Map(), sysexEnabled: false, onstatechange: null, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } };
  Object.defineProperty(navigator, "requestMIDIAccess", { configurable: true, value: async () => access });
}

async function run(width, height) {
  const size = width + "x" + height;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, serviceWorkers: "allow" });
  await ctx.addInitScript(fakeMidi);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push("pageerror " + String(e).slice(0, 200)));
  const picker = page.getByRole("dialog", { name: /^(Chansons|Songs)$/ });
  const click = async (loc) => {
    // Portrait on a phone is covered by the existing "turn your phone" screen.
    if (height > width) await loc.evaluate((el) => el.click());
    else await loc.tap();
  };
  const isOpen = async () => picker.waitFor({ state: "visible", timeout: 8000 }).then(() => true).catch(() => false);
  const close = async () => {
    if (await picker.count()) await click(picker.locator('[data-testid="start-song-picker-close"]'));
    await picker.waitFor({ state: "hidden", timeout: 3000 }).catch(() => {});
  };
  try {
    await page.goto(url, { waitUntil: "load" });
    const first = await isOpen();
    check(size + " first visit opens song picker", first);
    await page.waitForTimeout(1200);
    if (shots) {
      await page.screenshot({ path: shots + "/start-songs-" + size + ".png" });
      if (height > width) {
        // Portrait phones show the rotate-to-landscape screen on top. Hide it only for this
        // extra screenshot so the picker underneath can be inspected.
        await page.locator('[data-testid="portrait-guard"]').evaluateAll((els) => els.forEach((e) => { e.style.visibility = "hidden"; }));
        await page.screenshot({ path: shots + "/start-songs-" + size + "-without-portrait-guard.png" });
        await page.locator('[data-testid="portrait-guard"]').evaluateAll((els) => els.forEach((e) => { e.style.visibility = ""; }));
      }
    }
    const midi = await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => /Digital Keyboard/.test(b.textContent || "")), null, { timeout: 8000 }).then(() => true).catch(() => false);
    check(size + " MIDI auto-select works", midi);
    if (first) {
      const count = await picker.locator("[data-song-id]").count();
      check(size + " picker lists songs", count > 0, count + " songs");
      // Pick the second song
      await click(picker.locator("[data-song-id]").nth(1));
      await picker.waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});
      await page.locator('[data-testid="song-menu-button"]').waitFor({ state: "attached", timeout: 10000 }).catch(() => {});
      check(size + " choosing a song closes the picker and opens the song", (await picker.count()) === 0 && (await page.locator('[data-testid="song-menu-button"]').count()) === 1,
        (await page.locator('[data-testid="song-menu-button"]').allTextContents()).join(""));
      await page.waitForTimeout(1500);
    } else {
      const song = page.locator('[data-testid="builtin-songs"] [data-song-id]').nth(1);
      if (await song.count()) { await click(song); await page.waitForTimeout(3000); }
    }
    await page.reload({ waitUntil: "load" });
    const reloaded = await isOpen();
    check(size + " reload opens song picker", reloaded);
    if (reloaded) {
      await page.waitForTimeout(1500);
      await close();
      const song = await page.locator('[data-testid="song-menu-button"]').allTextContents();
      const piano = await page.locator("[data-piano-keyboard]").count();
      check(size + " closing picker shows the play view with the previous song", (await picker.count()) === 0 && piano > 0 && song.length === 1, song.join(""));
      if (shots) await page.screenshot({ path: shots + "/after-close-" + size + ".png" });
    }
    const start = await page.evaluate(async () => {
      const href = document.querySelector('link[rel="manifest"]')?.href;
      const m = await (await fetch(href)).json();
      await Promise.race([navigator.serviceWorker?.ready, new Promise((r) => setTimeout(r, 5000))]);
      return new URL(m.start_url, href).href;
    });
    const pwa = await ctx.newPage();
    pwa.setDefaultTimeout(8000);
    pwa.on("console", (m) => { if (m.type() === "error") errors.push("pwa: " + m.text().slice(0, 200)); });
    pwa.on("pageerror", (e) => errors.push("pwa pageerror " + String(e).slice(0, 200)));
    await pwa.goto(start, { waitUntil: "load" });
    const pwaOpen = await pwa.getByRole("dialog", { name: /^(Chansons|Songs)$/ }).waitFor({ state: "visible", timeout: 8000 }).then(() => true).catch(() => false);
    check(size + " installed PWA start_url opens song picker", pwaOpen, start);
    await pwa.close();
  } catch (e) {
    check(size + " run completed", false, String(e).split("\n")[0]);
  }
  if (await picker.count()) await close().catch(() => {});
  check(size + " 0 console errors", errors.length === 0, errors.join(" || "));
  await ctx.close();
}
async function filterCheck() {
  // Filtering changes the picker height and must not trigger the fatal error screen.
  const ctx = await browser.newContext({ viewport: { width: 1340, height: 800 }, hasTouch: true, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => window.addEventListener("error", (e) => { (window.__filterErrors ||= []).push(e.message); }));
  try {
    await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=en", { waitUntil: "load" });
    const picker = page.locator('[data-testid="start-song-picker"]');
    await picker.waitFor({ state: "visible", timeout: 15000 });
    await page.waitForTimeout(2000);
    for (const name of [/Échauffements|Warm-?ups?/, /^Toutes|^All/, /Intermédiaire|Intermediate/]) {
      await picker.getByRole("button", { name }).first().evaluate((el) => el.click());
      await page.waitForTimeout(700);
    }
    errors.push(...(await page.evaluate(() => window.__filterErrors || [])));
    const overlay = await page.locator("#error-overlay").isVisible();
    check("1340x800 filtering songs does not show the error screen", !overlay && errors.length === 0, errors.join(" | "));
  } catch (e) {
    check("1340x800 filtering songs", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}
await filterCheck();
await Promise.all([run(412, 915), run(915, 412)]);
await browser.close();
clearTimeout(guard);
console.log("RESULT " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
