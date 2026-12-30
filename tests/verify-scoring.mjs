#!/usr/bin/env node
// Piano Hero 37 - livelier score counting (Playwright, headless Chrome).
//
//   node tests/verify-scoring.mjs [url] [--shots DIR]
//
// Default url: http://localhost:18863/bach-to-basics/ . Pass the live URL to check production.
// Plays the warm-up "C Major Scale (1 octave)" and hits the notes with touch-like mouse presses
// on the on-screen keys, at 851x393, 915x412 (S20 FE landscape) and 1340x800 (Tab A11+):
//   - "+points" popups rise from the hit key, colour-matched to that key's sticker letter
//   - grade text FR « Parfait ! / Super ! / Bien / Raté », EN "Perfect! / Great! / Good / Miss"
//   - multiplier reaches x2, x3, x4 and the combo meter is visible and filling
//   - a wrong key breaks the combo: streak and multiplier back to x1, gentle break feedback
//   - the displayed score rolls up to the real value
//   - end tally: score counted up, accuracy, best combo, hits per grade, "Nouveau record !" / "New record!"
//   - prefers-reduced-motion: no +points popups
//   - 0 console errors
// Exit code 0 = all PASS, 1 = at least one FAIL.
import { createRequire } from "node:module";
import { waitForCountdown } from "./countdown-sync.mjs";
import { existsSync, mkdirSync, readFileSync, writeSync } from "node:fs";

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
let Midi;
for (const c of ["@tonejs/midi", "/workspace/games/bach-to-basics/node_modules/.pnpm/@tonejs+midi@2.0.28/node_modules/@tonejs/midi/build/Midi.js"]) {
  try {
    Midi = require(c).Midi;
    if (Midi) break;
  } catch {
    /* next */
  }
}

const args = process.argv.slice(2);
const shotsIdx = args.indexOf("--shots");
const shotsDir = shotsIdx >= 0 ? args[shotsIdx + 1] : null;
const url =
  args.find((a, i) => !a.startsWith("--") && (shotsIdx < 0 || i !== shotsIdx + 1)) ||
  "http://localhost:18863/bach-to-basics/";
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const results = [];
// Guard rails: one viewport/language run may take at most 90 s, the whole run 8 min.
const VIEWPORT_TIMEOUT_MS = 90000;
const GLOBAL_TIMEOUT_MS = 8 * 60000;
const globalTimer = setTimeout(() => {
  writeSync(1, "FAIL global timeout (8 min)\n");
  process.exit(1);
}, GLOBAL_TIMEOUT_MS);
globalTimer.unref?.();
let currentCtx = null;
async function withTimeout(label, fn) {
  let timer;
  const timeout = new Promise((_, rej) => {
    timer = setTimeout(() => rej(new Error("timeout " + VIEWPORT_TIMEOUT_MS / 1000 + " s")), VIEWPORT_TIMEOUT_MS);
  });
  try {
    await Promise.race([fn(), timeout]);
  } catch (e) {
    check(label + ": run finished within " + VIEWPORT_TIMEOUT_MS / 1000 + " s", false, String(e && e.message ? e.message : e).slice(0, 160));
    try {
      await currentCtx?.close();
    } catch {
      /* ignore */
    }
  } finally {
    clearTimeout(timer);
  }
}
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  writeSync(1, (ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "") + "\n");
}

const midiPath = new URL("../frontend/public/songs/warmup-c-major-scale.mid", import.meta.url);
const midiAlt = new URL("../frontend/dist/songs/warmup-c-major-scale.mid", import.meta.url);
const midiFile = existsSync(midiPath) ? midiPath : midiAlt;
const song = new Midi(readFileSync(midiFile));
const NOTES = song.tracks
  .flatMap((t) => t.notes.map((n) => ({ midi: n.midi, t: n.time })))
  .sort((a, b) => a.t - b.t);

const COLORS = { C: "#d30815", D: "#8e5393", E: "#df8216", F: "#17ed1b", G: "#0503de", A: "#18f3f0", B: "#099545" };
const LETTER = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
const expectedColor = (midi) => (midi % 12 in LETTER ? COLORS[LETTER[midi % 12]] : "#ffffff");

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

async function openSong(lang, vp, reducedMotion = false) {
  const ctx = await browser.newContext({
    viewport: { width: vp[0], height: vp[1] },
    hasTouch: true,
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  // Seed a small previous record so a completed run can beat it ("Nouveau record !").
  await ctx.addInitScript(() => {
    try {
      if (!localStorage.getItem("piano-hero-records"))
        localStorage.setItem("piano-hero-records", JSON.stringify({ "warmup-c-major-scale": { stars: 1, crown: false, accuracy: 10, score: 1 } }));
    } catch {}
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-testid=hero-hud]").count())) {
    await page.getByRole("button", { name: /Échauffements|Warm-?ups?/ }).first().click();
    await page.waitForTimeout(400);
    await page.locator(".builtin-songs > button").first().click();
    await page.waitForTimeout(1800);
  }
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 15000 });
  const kb = await page.locator("[data-piano-keyboard]").boundingBox();
  const st = JSON.parse((await page.locator("[data-piano-keyboard]").getAttribute("data-stickers")) || "null");
  const pos = (midi) => {
    const k = st?.keys?.find((q) => q.midi === midi);
    if (!k) return null;
    const black = k.label.includes("#");
    return { x: kb.x + k.key.x + k.key.w / 2, y: black ? kb.y + 8 : kb.y + kb.height - 6 };
  };
  return { ctx, page, errors, pos };
}

const hud = (page) =>
  page.evaluate(() => {
    const score = document.querySelector("[data-testid=hero-score]");
    const h = document.querySelector("[data-testid=hero-hud]");
    const pips = document.querySelector("[data-testid=hero-pips]");
    const num = (s) => Number(String(s ?? "").replace(/[^0-9]/g, ""));
    return {
      shown: score ? num(score.textContent) : null,
      real: score?.getAttribute("data-score") != null ? Number(score.getAttribute("data-score")) : score ? num(score.textContent) : null,
      streak: num(document.querySelector("[data-testid=hero-streak]")?.textContent),
      mult: Number(h?.getAttribute("data-mult") ?? 0),
      brk: h?.getAttribute("data-break"),
      pips: pips ? { visible: pips.getBoundingClientRect().width > 0, fill: pips.getAttribute("data-fill"), on: pips.querySelectorAll("i.on").length } : null,
      pops: [...document.querySelectorAll(".hero-pop.is-on")].map((e) => ({
        text: e.textContent,
        color: (e.dataset.color || "").toLowerCase(),
        midi: Number(e.dataset.midi),
      })),
      grade: document.querySelector("[data-testid=hero-feedback]")?.textContent ?? null,
    };
  });


// Song clock: the playback progress bar width is currentSeconds / totalDuration
// (totalDuration = end of the last note, 33.7125 s for this warm-up). Reading it
// times the presses on the game's own clock, so a slower start (live network,
// busy machine) does not shift them.
const SONG_DURATION = 33.7125;
const songClock = (page) =>
  page.evaluate(() => {
    const s = document.querySelector('[role="slider"]');
    const fill = s ? [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
    const pct = fill ? parseFloat(fill.style.width) : NaN;
    return Number.isFinite(pct) ? pct / 100 : 0;
  }).then((pct) => pct * SONG_DURATION);

// In-page key presses. External CDP mouse input (page.mouse) lands late, both
// locally and live (QA: median +111 ms local, +181 ms live), while events
// dispatched inside the page are on time. So the presses are scheduled inside
// the page, on animation frames, from the song clock (progress bar), and sent
// as pointer events on the keyboard canvas at the key position.
async function playInPage(page, pos, steps) {
  const plan = steps.map((st) => {
    const p = pos(st.midi);
    return { ...st, x: p?.x ?? 0, y: p?.y ?? 0 };
  });
  return page.evaluate(
    ({ plan, duration }) =>
      new Promise((resolve) => {
        const clock = () => {
          const s = document.querySelector('[role="slider"]');
          const fill = s ? [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
          const pct = fill ? parseFloat(fill.style.width) : NaN;
          return (Number.isFinite(pct) ? pct / 100 : 0) * duration;
        };
        const canvas = document.querySelector("[data-piano-keyboard] canvas");
        const ev = (type, x, y, buttons) =>
          canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons }));
        const num = (s) => Number(String(s ?? "").replace(/[^0-9]/g, ""));
        const readHud = () => {
          const score = document.querySelector("[data-testid=hero-score]");
          const h = document.querySelector("[data-testid=hero-hud]");
          const pips = document.querySelector("[data-testid=hero-pips]");
          return {
            shown: score ? num(score.textContent) : null,
            real: score?.getAttribute("data-score") != null ? Number(score.getAttribute("data-score")) : score ? num(score.textContent) : null,
            mult: Number(h?.getAttribute("data-mult") ?? 0),
            pips: pips ? { visible: pips.getBoundingClientRect().width > 0, fill: pips.getAttribute("data-fill") } : null,
            pops: [...document.querySelectorAll(".hero-pop.is-on")].map((e) => ({ text: e.textContent, color: (e.dataset.color || "").toLowerCase(), midi: Number(e.dataset.midi) })),
            grade: document.querySelector("[data-testid=hero-feedback]")?.textContent ?? null,
          };
        };
        const samples = [];
        let i = 0;
        let observeAt = -1;
        const frame = () => {
          const now = performance.now();
          if (observeAt >= 0 && now >= observeAt) {
            samples.push(readHud());
            observeAt = -1;
          }
          if (i >= plan.length) {
            if (observeAt < 0) return resolve(samples);
            return requestAnimationFrame(frame);
          }
          const el = clock();
          const st = plan[i];
          if (st.t <= el) {
            ev("pointerover", st.x, st.y, 0);
            ev("pointerdown", st.x, st.y, 1);
            const { x, y } = st;
            setTimeout(() => ev("pointerup", x, y, 0), 40);
            if (st.observe !== false) observeAt = now + 90;
            i++;
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
    { plan, duration: SONG_DURATION },
  );
}

async function shot(page, name) {
  if (shotsDir) await page.screenshot({ path: shotsDir + "/" + name });
}

/** Play notes[from..to) in time on the song clock; returns observations. */
async function playRange(page, pos, from, to, obs, tag, shotAt) {
  await page.locator("button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play]").first().click();
  await waitForCountdown(page);
  const steps = [];
  for (let i = from; i < to; i++) steps.push({ t: NOTES[i].t, midi: NOTES[i].midi });
  const samples = await playInPage(page, pos, steps);
  for (const s of samples) {
    for (const p of s.pops) obs.pops.push(p);
    if (s.grade) obs.grades.add(s.grade);
    obs.mults.add(s.mult);
    if (s.pips?.visible) obs.meterVisible = true;
    if (s.pips && Number(s.pips.fill) > 0) obs.meterFilled = true;
    if (s.shown !== null && s.real !== null && s.shown < s.real) obs.rolling = true;
  }
  // No screenshot here: a capture stalls the page, and the next note can be
  // missed before the combo-break check. Mid-song shots are taken separately.
  void shotAt;
}

const VIEWPORTS = [
  [851, 393],
  [915, 412],
  [1340, 800],
];

for (const vp of VIEWPORTS) {
  for (const lang of ["fr", "en"]) {
    const tag = vp.join("x") + "-" + lang;
    await withTimeout(tag, async () => {
    const { ctx, page, errors, pos } = await openSong(lang, vp);
    currentCtx = ctx;
    const obs = { pops: [], grades: new Set(), mults: new Set(), meterVisible: false, meterFilled: false, rolling: false };

    // Phase 1: hit the first 31 notes -> multiplier x2 (10), x3 (20), x4 (30)
    await playRange(page, pos, 0, 31, obs, tag, 3);
    await page.waitForTimeout(300);
    const afterHits = await hud(page);

    const goodPops = obs.pops.filter((p) => /^\+\d+$/.test(p.text));
    check(tag + ": +points popups appear on hits", goodPops.length > 0, goodPops.length + " seen");
    const badColor = goodPops.filter((p) => p.color !== expectedColor(p.midi));
    check(tag + ": popup colour matches the key sticker letter (white on black keys)", goodPops.length > 0 && badColor.length === 0, badColor.map((p) => p.midi + ":" + p.color).join(" ") || [...new Set(goodPops.map((p) => p.midi + ":" + p.color))].slice(0, 6).join(" "));
    const want = lang === "fr" ? ["Parfait !", "Super !", "Bien"] : ["Perfect!", "Great!", "Good"];
    const grades = [...obs.grades];
    check(tag + ": grade text " + want.join(" / "), grades.some((g) => want.includes(g)), grades.join(", ") || "none");
    check(tag + ": multiplier reaches x2, x3, x4", [2, 3, 4].every((m) => obs.mults.has(m)) || afterHits.mult === 4, "seen " + [...obs.mults].join(",") + " now x" + afterHits.mult);
    check(tag + ": combo meter visible and filling", obs.meterVisible && obs.meterFilled, JSON.stringify(afterHits.pips));
    check(tag + ": displayed score rolls up toward the real value", obs.rolling, obs.rolling ? "saw displayed < real" : "never");

    // Phase 2: wrong key breaks the combo
    const wrong = NOTES[31] ? (NOTES[31].midi === 61 ? 63 : 61) : 61;
    await playInPage(page, pos, [{ t: -1, midi: wrong, observe: false }]);
    await page.waitForTimeout(80);
    const brk = await hud(page);
    await shot(page, "combo-break-" + tag + ".png");
    check(tag + ": combo break resets streak and multiplier to x1", brk.streak === 0 && brk.mult === 1, "streak " + brk.streak + " x" + brk.mult);
    check(tag + ": combo break shows gentle feedback on the HUD", brk.brk === "1", "data-break=" + brk.brk);
    const missText = lang === "fr" ? "Raté" : "Miss";
    check(tag + ": miss text " + missText, brk.grade === missText || obs.grades.has(missText), String(brk.grade));

    // Phase 3: finish the song
    const obs2 = { pops: [], grades: new Set(), mults: new Set() };
    const t0 = Date.now();
    // continue from note 31 using the song clock: elapsed since start is unknown, so read the transport time
    const elapsed = async () =>
      page.evaluate(() => {
        const m = document.body.innerText.match(/(\d+):(\d\d)/);
        return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
      });
    void t0;
    void elapsed;
    // Simpler: wait for the end; missed notes do not stop the tally.
    await page.locator("[data-testid=hero-results]").waitFor({ timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(250);
    const early = await page.evaluate(() => {
      const s = document.querySelector("[data-testid=hero-results-score]");
      return s ? { text: s.textContent, target: s.getAttribute("data-target") } : null;
    });
    await page.waitForTimeout(1600);
    const tally = await page.evaluate(() => {
      const q = (id) => document.querySelector("[data-testid=" + id + "]");
      const s = q("hero-results-score");
      return {
        open: !!q("hero-results"),
        score: s?.textContent ?? null,
        target: s?.getAttribute("data-target") ?? null,
        accuracy: q("victory-accuracy")?.textContent ?? null,
        combo: q("victory-combo")?.textContent ?? null,
        record: q("new-best")?.textContent ?? null,
        grades: ["perfect", "good", "ok", "miss"].map((g) => q("grade-" + g)?.textContent ?? null),
      };
    });
    await shot(page, "end-tally-" + tag + ".png");
    const num = (s) => Number(String(s ?? "").replace(/[^0-9]/g, ""));
    check(tag + ": end tally opens", tally.open, String(tally.open));
    check(tag + ": end tally score reaches the final value", tally.open && tally.target !== null && num(tally.score) === Number(tally.target), "shown " + tally.score + " target " + tally.target);
    check(tag + ": end tally score counted up (early value below final)", tally.open && early && early.target !== null && num(early.text) < Number(early.target), early ? "early " + early.text + " target " + early.target : "no score");
    check(tag + ": end tally shows accuracy and best combo", /\d/.test(tally.accuracy ?? "") && /\d/.test(tally.combo ?? ""), tally.accuracy + " / " + tally.combo);
    check(tag + ": end tally shows hits per grade", tally.grades.every((g) => g && /\d/.test(g)), tally.grades.join(" | "));
    const rec = lang === "fr" ? "Nouveau record !" : "New record!";
    check(tag + ": new record flash " + rec, tally.record === rec, String(tally.record));
    check(tag + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
    });
  }
}

// Reduced motion at 915x412: no +points popups
{
  await withTimeout("915x412 reduced motion", async () => {
  const { ctx, page, errors, pos } = await openSong("fr", [915, 412], true);
  currentCtx = ctx;
  const obs = { pops: [], grades: new Set(), mults: new Set() };
  await playRange(page, pos, 0, 6, obs, "reduced", 0);
  const s = await hud(page);
  check("915x412 reduced motion: hits still score", (s.real ?? 0) > 0, "score " + s.real);
  check("915x412 reduced motion: no +points popups", obs.pops.length === 0, obs.pops.length + " popups");
  check("915x412 reduced motion: displayed score equals real score (no roll-up)", s.shown === s.real, s.shown + " vs " + s.real);
  check("915x412 reduced motion: 0 console/page errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
  });
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log("\n" + (results.length - failed.length) + "/" + results.length + " PASS");
process.exit(failed.length ? 1 : 0);
