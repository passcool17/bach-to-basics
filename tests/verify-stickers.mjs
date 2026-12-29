#!/usr/bin/env node
// Piano Hero 37 - note stickers on the on-screen keys (Playwright, headless Chrome).
//
//   node tests/verify-stickers.mjs [url] [--shots DIR]
//
// Default url: http://localhost:18847/bach-to-basics/ . Pass the live URL to check production.
// Checks, FR and EN, at 915x412 (S20 FE landscape), 1340x800 (Tab A11+ landscape) and 1280x800:
//   - stickers ON by default: all 37 keys C2-C5 have a sticker
//   - white keys: big letter C D E F G A B only, letter colour = sticker colour of that pitch class
//   - black keys: sharp only (C#, D#, F#, G#, A#), white text
//   - no solfège (Do Ré Mi Fa Sol La Si), no octave number, same letters in FR and EN
//   - stickers sit at the bottom of their key, inside the key
//   - Settings toggle "Stickers"/"Autocollants" hides them, the choice survives a reload
//   - pressed keys still light up with stickers on
//   - 0 console errors, 0 page errors
// Exit code 0 = all PASS, 1 = at least one FAIL.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
let chromium;
for (const c of [process.env.PLAYWRIGHT_MODULE, "/workspace/stage-live/node_modules/playwright-core/index.js"].filter(Boolean)) {
  try {
    if (c.startsWith("/") && !existsSync(c)) continue;
    const mod = require(c);
    chromium = mod.chromium ?? mod.default?.chromium;
    if (chromium) break;
  } catch {
    /* next */
  }
}
if (!chromium) {
  console.error("Playwright not found");
  process.exit(2);
}

const args = process.argv.slice(2);
const shotsIdx = args.indexOf("--shots");
const shotsDir = shotsIdx >= 0 ? args[shotsIdx + 1] : null;
const url =
  args.find((a, i) => !a.startsWith("--") && (shotsIdx < 0 || i !== shotsIdx + 1)) ||
  "http://localhost:18847/bach-to-basics/";
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
}

// Sampled from the product sheet (images/stickers-5.jpg), big letter cores.
const COLORS = { C: "#d30815", D: "#8e5393", E: "#df8216", F: "#17ed1b", G: "#0503de", A: "#18f3f0", B: "#099545" };
const LETTER = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
const SHARP = { 1: "C#", 3: "D#", 6: "F#", 8: "G#", 10: "A#" };
const SOLFEGE = /\b(Do|Ré|Mi|Fa|Sol|La|Si)\b/;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});

async function openPage(lang, vp) {
  const ctx = await browser.newContext({
    viewport: { width: vp[0], height: vp[1] },
    hasTouch: vp[0] < 1400,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(2500);
  return { ctx, page, errors };
}

const readStickers = (page) =>
  page.evaluate(() => {
    const el = document.querySelector("[data-piano-keyboard]");
    const raw = el?.getAttribute("data-stickers");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return { bad: raw };
    }
  });

async function shot(page, name) {
  if (shotsDir) await page.screenshot({ path: shotsDir + "/" + name });
}

async function openSettings(page) {
  await page.getByRole("button", { name: /^(Ouvrir les réglages|Open settings)$/ }).click();
  await page.waitForTimeout(600);
}
async function closeSettings(page) {
  const c = page.locator('button[aria-label="Close settings"], button[aria-label="Fermer les réglages"]').first();
  await c.click();
  await page.waitForTimeout(500);
}
const stickerSwitch = (page) => page.getByRole("switch", { name: /^(Stickers|Autocollants)$/ }).first();

function verifyAll(data, tag) {
  if (!data || !Array.isArray(data.keys)) {
    check(tag + ": stickers present on the keys", false, "no data-stickers on [data-piano-keyboard]");
    return;
  }
  const keys = data.keys;
  const midis = keys.map((k) => k.midi).sort((a, b) => a - b);
  const want = Array.from({ length: 37 }, (_, i) => 36 + i);
  check(tag + ": 37 stickers, one per key C2-C5", data.on === true && JSON.stringify(midis) === JSON.stringify(want), "on=" + data.on + " count=" + keys.length);
  const badLetter = [];
  const badColor = [];
  const badPlace = [];
  const badText = [];
  for (const k of keys) {
    const pc = k.midi % 12;
    const white = pc in LETTER;
    const exp = white ? LETTER[pc] : SHARP[pc];
    if (k.label !== exp) badLetter.push(k.midi + ":" + k.label + "≠" + exp);
    if (SOLFEGE.test(k.label) || /\d/.test(k.label)) badText.push(k.midi + ":" + k.label);
    if (white) {
      if (String(k.color).toLowerCase() !== COLORS[exp]) badColor.push(k.midi + ":" + k.color);
    } else if (String(k.textColor).toLowerCase() !== "#ffffff") badColor.push(k.midi + ":text " + k.textColor);
    // bottom of the key, inside it
    const s = k.box, key = k.key;
    if (!s || !key) { badPlace.push(k.midi + ":nobox"); continue; }
    // sticker box is relative to its own key (key-local coordinates)
    const inside = s.x >= -0.5 && s.x + s.w <= key.w + 0.5 && s.y >= 0 && s.y + s.h <= key.h + 0.5;
    const bottom = s.y + s.h / 2 > key.y + key.h * 0.6;
    if (!inside || !bottom) badPlace.push(k.midi + (inside ? "" : " outside") + (bottom ? "" : " not-bottom"));
  }
  check(tag + ": letter per key (white C-B, black sharp only)", badLetter.length === 0, badLetter.join(" ") || "37/37");
  check(tag + ": no solfège, no octave number", badText.length === 0, badText.join(" ") || "ok");
  check(tag + ": sticker colour per pitch class (white) / white text (black)", badColor.length === 0, badColor.join(" ") || "37/37");
  check(tag + ": stickers at the bottom of the key, inside it", badPlace.length === 0, badPlace.join(" ") || "37/37");
  const small = keys.filter((k) => k.fontPx < 9).map((k) => k.midi + ":" + k.fontPx);
  check(tag + ": letter size at least 9 px", small.length === 0, small.join(" ") || "min " + Math.min(...keys.map((k) => k.fontPx)).toFixed(1) + " px");
}

const VIEWPORTS = [
  [915, 412],
  [1340, 800],
  [1280, 800],
];

for (const vp of VIEWPORTS) {
  for (const lang of ["fr", "en"]) {
    const tag = vp.join("x") + " " + lang;
    const { ctx, page, errors } = await openPage(lang, vp);
    const data = await readStickers(page);
    verifyAll(data, tag);
    await shot(page, "stickers-on-" + vp.join("x") + "-" + lang + ".png");

    // pressed key still lights up: press a white key and a black key with the mouse
    const kb = await page.locator("[data-piano-keyboard]").boundingBox();
    let pressedOk = null;
    if (kb && data?.keys) {
      const k = data.keys.find((q) => q.midi === 60);
      const clip = { x: kb.x, y: kb.y, width: kb.width, height: kb.height };
      const before = await page.screenshot({ clip });
      await page.mouse.move(kb.x + k.key.x + k.key.w / 2, kb.y + k.key.y + k.key.h * 0.35);
      await page.mouse.down();
      await page.waitForTimeout(250);
      const during = await page.screenshot({ clip });
      await shot(page, "stickers-pressed-" + vp.join("x") + "-" + lang + ".png");
      await page.mouse.up();
      pressedOk = !before.equals(during);
    }
    check(tag + ": pressing a key changes its look (pressed state)", pressedOk === true, String(pressedOk));

    // Geometry: every sticker (idle, and pressed = key moved down 5 px white / 3 px black)
    // stays above the playback bar and inside the visible keyboard area.
    {
      const geo = await page.evaluate(() => {
        const kbEl = document.querySelector("[data-piano-keyboard]");
        const kb = kbEl.getBoundingClientRect();
        const slider = document.querySelector('[role="slider"]');
        let bar = slider;
        while (bar && bar.parentElement && !(bar.className || "").toString().includes("flex-col")) bar = bar.parentElement;
        const br = bar ? bar.getBoundingClientRect() : null;
        const st = JSON.parse(kbEl.getAttribute("data-stickers") || "null");
        return {
          kb: { top: kb.top, bottom: kb.bottom, left: kb.left, right: kb.right },
          bar: br ? { top: br.top, bottom: br.bottom, left: br.left, right: br.right } : null,
          keys: st?.keys ?? [],
        };
      });
      const checkGeo = (state) => {
        const bad = [];
        const limit = Math.min(geo.kb.bottom, geo.bar ? geo.bar.top : Infinity);
        for (const k of geo.keys) {
          const white = !k.label.includes("#");
          const press = state === "pressed" ? (white ? 5 : 3) : 0;
          const top = geo.kb.top + k.box.y + press;
          const bottom = top + k.box.h;
          const left = geo.kb.left + k.key.x + k.box.x;
          const right = left + k.box.w;
          const hitsBar =
            geo.bar && bottom > geo.bar.top + 0.01 && top < geo.bar.bottom && right > geo.bar.left && left < geo.bar.right;
          if (hitsBar || bottom > limit + 0.01 || top < geo.kb.top - 0.01)
            bad.push(k.midi + " bottom=" + bottom.toFixed(1) + " limit=" + limit.toFixed(1));
        }
        return bad;
      };
      const idleBad = checkGeo("idle");
      const pressBad = checkGeo("pressed");
      const barTop = geo.bar ? geo.bar.top.toFixed(1) : "none";
      check(tag + ": geometry idle: stickers above the playback bar (bar top " + barTop + ", keyboard bottom " + geo.kb.bottom.toFixed(1) + ")", geo.keys.length === 37 && idleBad.length === 0, idleBad.join(" ") || "37/37");
      check(tag + ": geometry pressed: stickers above the playback bar", geo.keys.length === 37 && pressBad.length === 0, pressBad.join(" ") || "37/37");
    }

    // toggle
    await openSettings(page);
    const sw = stickerSwitch(page);
    const hasSwitch = (await sw.count()) > 0;
    const checked = hasSwitch ? await sw.getAttribute("aria-checked") : null;
    check(tag + ": Settings has a Stickers switch, ON by default", hasSwitch && checked === "true", "found=" + hasSwitch + " aria-checked=" + checked);
    if (hasSwitch) {
      await sw.scrollIntoViewIfNeeded();
      await shot(page, "settings-stickers-" + vp.join("x") + "-" + lang + ".png");
      await sw.click();
      await page.waitForTimeout(400);
      await closeSettings(page);
      const off = await readStickers(page);
      check(tag + ": toggle OFF hides the stickers", !!off && off.on === false && off.keys.length === 0, JSON.stringify(off && { on: off.on, n: off.keys?.length }));
      await shot(page, "stickers-off-" + vp.join("x") + "-" + lang + ".png");
      await page.reload({ waitUntil: "load" });
      await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
      await page.waitForTimeout(2500);
      const off2 = await readStickers(page);
      check(tag + ": OFF survives reload", !!off2 && off2.on === false && off2.keys.length === 0, JSON.stringify(off2 && { on: off2.on, n: off2.keys?.length }));
      await openSettings(page);
      await stickerSwitch(page).click();
      await page.waitForTimeout(400);
      await closeSettings(page);
      await page.reload({ waitUntil: "load" });
      await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
      await page.waitForTimeout(2500);
      const on2 = await readStickers(page);
      check(tag + ": ON again survives reload", !!on2 && on2.on === true && on2.keys.length === 37, JSON.stringify(on2 && { on: on2.on, n: on2.keys?.length }));
    }
    check(tag + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log("\n" + (results.length - failed.length) + "/" + results.length + " PASS");
process.exit(failed.length ? 1 : 0);
