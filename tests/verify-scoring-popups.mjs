// QA 2026-12-29 scoring P2 checks: popup contrast, popups above the keyboard
// and its stickers, one popup per chord note.
// Usage: node tests/verify-scoring-popups.mjs <url>
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { writeSync } from "node:fs";
import { waitForCountdown } from "./countdown-sync.mjs";

const url = process.argv[2] || "http://localhost:18863/bach-to-basics/";
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) pass++; else fail++;
  writeSync(1, (ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "") + "\n");
}
const guard = setTimeout(() => { writeSync(1, "FAIL global timeout\n"); process.exit(1); }, 170000);

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

async function open(vp, lang, songIndex) {
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-testid=hero-hud]").count())) {
    await page.getByRole("button", { name: /Échauffements|Warm-?ups?/ }).first().click();
    await page.waitForTimeout(400);
    await page.locator(".builtin-songs > button").nth(songIndex).click();
    await page.waitForTimeout(1800);
  }
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 15000 });
  return { ctx, page, errors };
}

// Press keys inside the page, scheduled on the song clock (progress bar).
async function pressOnClock(page, plan, duration) {
  await page.locator("button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play]").first().click();
  await waitForCountdown(page);
  await page.evaluate(({ plan, duration }) => {
    const clock = () => {
      const s = document.querySelector('[role="slider"]');
      const f = s ? [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
      return (f ? parseFloat(f.style.width) || 0 : 0) / 100 * duration;
    };
    const canvas = document.querySelector("[data-piano-keyboard] canvas");
    const ev = (type, x, y, b, id) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: id, pointerType: "mouse", isPrimary: id === 1, button: 0, buttons: b }));
    const done = new Set();
    // Right after the Play click the transport may not run yet (live, first
    // load): a press before it starts is ignored. Wait until the song clock
    // has moved, then press; notes at t = 0 are still inside the hit window.
    let started = false;
    const frame = () => {
      const el = clock();
      if (!started) {
        if (el <= 0 && !document.querySelector('button[aria-label="Pause"]')) return requestAnimationFrame(frame);
        started = true;
      }
      plan.forEach((p, k) => {
        if (done.has(k) || p.t > el) return;
        done.add(k);
        const id = k + 1;
        ev("pointerover", p.x, p.y, 0, id);
        ev("pointerdown", p.x, p.y, 1, id);
        setTimeout(() => ev("pointerup", p.x, p.y, 0, id), 40);
      });
      if (done.size < plan.length && el < 30) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, { plan, duration });
}

async function keyPositions(page) {
  const kb = await page.locator("[data-piano-keyboard]").boundingBox();
  const st = JSON.parse(await page.locator("[data-piano-keyboard]").getAttribute("data-stickers"));
  return (midi) => {
    const k = st.keys.find((q) => q.midi === midi);
    const black = k.label.includes("#");
    return { x: kb.x + k.key.x + k.key.w / 2, y: black ? kb.y + 8 : kb.y + kb.height - 6 };
  };
}

const lum = (c) => {
  const v = c.map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
const ratio = (a, b) => { const x = lum(parse(a)), y = lum(parse(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const LETTER = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };

// 1 + 2: C major scale, sample popups while they are fully visible
const seenColors = {};
for (const vp of [[851, 393], [915, 412], [1340, 800]]) {
  const tag = vp.join("x");
  const { ctx, page, errors } = await open(vp, "fr", 0);
  const pos = await keyPositions(page);
  const scale = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60];
  await pressOnClock(page, scale.map((m, i) => ({ t: i * 0.75, midi: m, ...pos(m) })), 33.7125);
  let worstOverlap = -Infinity; // popup bottom minus sticker top; > 0 means overlap
  let worstKb = -Infinity; // popup bottom minus keyboard top
  let samples = 0, stickerHits = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 11500) {
    const r = await page.evaluate(() => {
      const kb = document.querySelector("[data-piano-keyboard]").getBoundingClientRect();
      const st = JSON.parse(document.querySelector("[data-piano-keyboard]").getAttribute("data-stickers"));
      const pops = [...document.querySelectorAll(".hero-pop.is-on")].filter((e) => Number(getComputedStyle(e).opacity) > 0.6).map((e) => {
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        return { midi: Number(e.dataset.midi), text: e.textContent, color: cs.color, stroke: cs.webkitTextStrokeColor, rect: { l: r.left, r: r.right, t: r.top, b: r.bottom } };
      });
      const stickers = st.keys.map((k) => ({ midi: k.midi, l: kb.left + k.key.x + k.box.x, r: kb.left + k.key.x + k.box.x + k.box.w, t: kb.top + k.key.y + k.box.y, b: kb.top + k.key.y + k.box.y + k.box.h }));
      return { kbTop: kb.top, pops, stickers };
    });
    for (const p of r.pops) {
      samples++;
      worstKb = Math.max(worstKb, p.rect.b - r.kbTop);
      for (const s of r.stickers) {
        const ox = Math.min(p.rect.r, s.r) - Math.max(p.rect.l, s.l);
        const oy = Math.min(p.rect.b, s.b) - Math.max(p.rect.t, s.t);
        if (ox > 0 && oy > 0) { stickerHits++; worstOverlap = Math.max(worstOverlap, oy); }
      }
      const letter = LETTER[p.midi % 12];
      if (!letter) continue; // black keys: white text, checked by the unit test
      const cr = ratio(p.color, p.stroke);
      if (!seenColors[letter] || seenColors[letter].cr > cr) seenColors[letter] = { cr, color: p.color, stroke: p.stroke, tag };
    }
    await page.waitForTimeout(40);
  }
  check(tag + ": popups sampled", samples > 0, samples + " samples");
  check(tag + ": no popup overlaps a sticker", stickerHits === 0, stickerHits ? stickerHits + " overlaps, deepest " + worstOverlap.toFixed(1) + " px" : "0 overlaps");
  check(tag + ": popups stay fully above the keyboard top", samples > 0 && worstKb <= 0, "lowest popup bottom vs keyboard top: " + (worstKb === -Infinity ? "n/a" : worstKb.toFixed(1) + " px"));
  check(tag + ": 0 page errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
}
for (const letter of ["C", "D", "E", "F", "G", "A", "B"]) {
  const c = seenColors[letter];
  check("contrast " + letter + ": text vs outline >= 3:1", !!c && c.cr >= 3, c ? c.color + " on " + c.stroke + " = " + c.cr.toFixed(2) + ":1 (" + c.tag + ")" : "not seen");
}

// 3: Basic Chords, chord 1 = 4 simultaneous notes
for (const lang of ["fr", "en"]) {
  const { ctx, page, errors } = await open([915, 412], lang, 2);
  const title = await page.evaluate(() => document.body.innerText.match(/Basic Chords[^\n]*/)?.[0] ?? "");
  const pos = await keyPositions(page);
  const chord = [48, 60, 64, 67];
  await pressOnClock(page, chord.map((m) => ({ t: 0, midi: m, ...pos(m) })), 1);
  let best = { n: 0, texts: [] };
  const t0 = Date.now();
  while (Date.now() - t0 < 2500) {
    const pops = await page.evaluate(() => [...document.querySelectorAll(".hero-pop.is-on")].map((e) => e.dataset.midi + ":" + e.textContent));
    if (pops.length > best.n) best = { n: pops.length, texts: pops };
    await page.waitForTimeout(30);
  }
  const score = await page.evaluate(() => document.querySelector("[data-testid=hero-score]")?.getAttribute("data-score"));
  check("915x412-" + lang + ": Basic Chords loaded", /Basic Chords/.test(title), title || "title not found");
  check("915x412-" + lang + ": 4 simultaneous hits give 4 popups", best.n === 4, best.n + " popups " + best.texts.join(" ") + ", score " + score);
  check("915x412-" + lang + ": 0 page errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

await browser.close();
clearTimeout(guard);
writeSync(1, pass + "/" + (pass + fail) + " PASS\n");
process.exit(fail ? 1 : 0);
