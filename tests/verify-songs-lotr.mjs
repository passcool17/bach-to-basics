#!/usr/bin/env node
// Piano Hero 37 - The Lord of the Rings, The Shire theme, three levels.
//   node tests/verify-songs-lotr.mjs [url] [--shots DIR] [--only 915x412-fr] [--song lotr-the-shire]
import { createRequire } from "node:module";
import { existsSync, mkdirSync, writeSync } from "node:fs";
import { waitForCountdown } from "./countdown-sync.mjs";

const require = createRequire(import.meta.url);
let chromium;
for (const c of [process.env.PLAYWRIGHT_MODULE, "playwright-core", "/workspace/stage-live/node_modules/playwright-core/index.js"].filter(Boolean)) {
  try {
    const mod = require(c);
    chromium = mod.chromium ?? mod.default?.chromium;
    if (chromium) break;
  } catch { /* try next */ }
}
if (!chromium) throw new Error("Playwright not found");

let Midi;
for (const c of [
  new URL("../frontend/package.json", import.meta.url),
  new URL("../node_modules/", import.meta.url),
]) {
  try {
    if (existsSync(c)) Midi = createRequire(c)("@tonejs/midi").Midi;
    if (Midi) break;
  } catch { /* try next */ }
}
if (!Midi) {
  const fallback = "/workspace/games/bach-to-basics/node_modules/.pnpm/@tonejs+midi@2.0.28/node_modules/@tonejs/midi/build/Midi.js";
  Midi = require(fallback).Midi;
}

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const shotsDir = option("--shots");
const only = option("--only");
const onlySong = option("--song");
const url = args.find((a, i) => !a.startsWith("--") && !["--shots", "--only", "--song"].includes(args[i - 1])) || "http://localhost:18863/bach-to-basics/";
const base = url.endsWith("/") ? url : url + "/";
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

let passed = 0, failed = 0;
function check(name, ok, detail = "") {
  if (ok) passed++; else failed++;
  writeSync(1, (ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "") + "\n");
}

const SONGS = [
  { id: "lotr-the-shire", fr: "The Lord of the Rings — The Shire", en: "The Lord of the Rings — The Shire", diff: { fr: "Très facile", en: "Very Easy" } },
  { id: "lotr-the-shire-facile", fr: "The Lord of the Rings — The Shire (Facile)", en: "The Lord of the Rings — The Shire (Easy)", diff: { fr: "Facile", en: "Easy" } },
  { id: "lotr-the-shire-intermediaire", fr: "The Lord of the Rings — The Shire (Intermédiaire)", en: "The Lord of the Rings — The Shire (Intermediate)", diff: { fr: "Intermédiaire", en: "Intermediate" } },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

async function toGrid(page) {
  if (await page.locator(".builtin-songs > button").count()) return;
  const home = page.locator("[data-testid=hero-home]");
  if (await home.count()) {
    await home.first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
  if (await page.locator(".builtin-songs > button").count()) return;
  const songs = page.locator("[data-testid=song-switcher] button").filter({ hasText: /^(Songs|Chansons|Morceaux)$/ });
  if (await songs.count()) {
    await songs.first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
  await page.locator(".builtin-songs > button").first().waitFor({ timeout: 15000 }).catch(() => {});
}

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

try {
  for (const vp of [[915, 412], [1340, 800]]) {
    for (const lang of ["en", "fr"]) {
      const tag = vp.join("x") + "-" + lang;
      if (only && only !== tag) continue;
      const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true });
      // Listen to the game's own transport ticks (every animation frame).
      await ctx.addInitScript(() => {
        const original = Map.prototype.set;
        Map.prototype.set = function (key, value) {
          if (key === "transport:tick" && Array.isArray(value)) window.__lotrTicks = this;
          return original.call(this, key, value);
        };
      });
      const page = await ctx.newPage();
      page.on("response", (r) => {
        if (r.status() >= 400) writeSync(1, "HTTP " + r.status() + " " + r.url() + "\n");
      });
      const errors = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
      page.on("pageerror", (e) => errors.push("pageerror: " + String(e.message)));
      await page.goto(base + (base.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
      await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
      await page.waitForTimeout(1200);
      await toGrid(page);

      const cards = await page.evaluate(() =>
        [...document.querySelectorAll(".builtin-songs > button")].map((b) => ({
          id: b.getAttribute("data-song-id"),
          text: b.textContent.replace(/\s+/g, " ").trim(),
        })),
      );
      check(tag + ": home lists 49 built-in songs", cards.length === 49, cards.length + " cards");
      check(tag + ": exactly three The Lord of the Rings — The Shire entries", cards.filter((c) => c.id?.startsWith("lotr-the-shire")).length === 3);

      for (const s of SONGS) {
        const card = cards.find((c) => c.id === s.id);
        const text = card?.text ?? "";
        const exactBase = s.id !== "lotr-the-shire" || !text.includes("The Lord of the Rings — The Shire (");
        check(tag + ": song list shows " + s[lang], !!card && text.includes(s[lang]) && exactBase && text.includes(s.diff[lang]) && text.includes("Shore"), text || "missing");
      }
      if (shotsDir) {
        await page.locator('.builtin-songs > button[data-song-id="lotr-the-shire"]').scrollIntoViewIfNeeded().catch(() => {});
        await page.evaluate(() => {
          const b = document.querySelector('.builtin-songs > button[data-song-id="lotr-the-shire"]');
          let p = b?.parentElement;
          while (p) {
            if (p.scrollHeight > p.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) {
              // Keep the card below the sticky filter bar.
              const delta = b.getBoundingClientRect().top - 112;
              p.scrollTop += delta;
              break;
            }
            p = p.parentElement;
          }
        });
        await page.waitForTimeout(300);
        await page.screenshot({ path: shotsDir + "/song-list-" + tag + ".png" });
      }

      for (const s of SONGS) {
        if (onlySong && onlySong !== s.id) continue;
        let notes = [];
        let duration = 0;
        try {
          const mid = await fetch(base + "songs/" + s.id + ".mid");
          const xml = await fetch(base + "songs/" + s.id + ".musicxml");
          check(tag + ": " + s.id + " files served", mid.ok && xml.ok, "mid " + mid.status + ", xml " + xml.status);
          if (mid.ok) {
            const m = new Midi(Buffer.from(await mid.arrayBuffer()));
            const tracks = m.tracks.filter((t) => t.notes.length);
            const all = tracks.flatMap((t) => t.notes.map((n) => ({ midi: n.midi, start: n.time, end: n.time + n.duration })));
            notes = all.map((n) => ({ midi: n.midi, t: n.start })).sort((a, b) => a.t - b.t);
            duration = Math.max(...all.map((n) => n.end));
            let overlaps = 0;
            for (let i = 0; i < all.length; i++)
              for (let j = i + 1; j < all.length; j++)
                if (all[i].midi === all[j].midi && all[i].start < all[j].end - 1e-6 && all[j].start < all[i].end - 1e-6) overlaps++;
            const pitches = all.map((n) => n.midi);
            check(tag + ": " + s.id + " C2-C5, two hands, 30-60 s, no overlaps",
              tracks.length === 2 && pitches.length > 0 && Math.min(...pitches) >= 36 && Math.max(...pitches) <= 72 &&
              m.duration >= 30 && m.duration <= 60 && overlaps === 0,
              all.length + " notes, MIDI " + Math.min(...pitches) + "-" + Math.max(...pitches) + ", " + m.duration.toFixed(1) + " s, " + overlaps + " overlaps");
          }
          if (xml.ok) {
            const text = await xml.text();
            const xs = [...text.matchAll(/<pitch>([\s\S]*?)<\/pitch>/g)].map(([, p]) => {
              const get = (t) => p.match(new RegExp("<" + t + ">([^<]+)<"))?.[1];
              return 12 * (Number(get("octave")) + 1) + STEP[get("step")] + Number(get("alter") ?? 0);
            });
            check(tag + ": " + s.id + " sheet within C2-C5", xs.length === notes.length && xs.length > 0 && Math.min(...xs) >= 36 && Math.max(...xs) <= 72);
          }
        } catch (e) {
          check(tag + ": " + s.id + " files readable", false, String(e));
        }

        await toGrid(page);
        const btn = page.locator('.builtin-songs > button[data-song-id="' + s.id + '"]');
        let opened = false;
        if (await btn.count()) {
          await btn.scrollIntoViewIfNeeded().catch(() => {});
          await btn.click();
          await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(500);
          opened = (await page.locator("[data-testid=hero-hud]").count()) > 0;
        }
        const shown = await page.evaluate(() => document.body.innerText);
        check(tag + ": " + s.id + " opens in practice", opened && shown.replace(/\s+/g, " ").includes(s[lang]));

        if (opened && notes.length) {
          await page.evaluate(({ notes, duration }) => {
            const el = document.querySelector("[data-piano-keyboard]");
            const canvas = el.querySelector("canvas");
            const press = (midi, down, pid) => {
              const kb = el.getBoundingClientRect();
              const st = JSON.parse(el.getAttribute("data-stickers") || "null");
              const k = st?.keys?.find((q) => q.midi === midi);
              if (!k) return false;
              const x = kb.x + k.key.x + k.key.w / 2;
              const y = k.label.includes("#") ? kb.y + 8 : kb.y + kb.height - 6;
              canvas.dispatchEvent(new PointerEvent(down ? "pointerdown" : "pointerup", {
                bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y,
                pointerId: pid, pointerType: "mouse", isPrimary: pid === 1, button: 0, buttons: down ? 1 : 0,
              }));
              return true;
            };
            // Game clock: transport ticks, with the progress bar as a fallback.
            const clock = () => {
              const slider = document.querySelector('[role="slider"][aria-label="Playback position"]') || document.querySelector('[role="slider"]');
              const fill = slider ? [...slider.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
              const pct = fill ? parseFloat(fill.style.width) : NaN;
              return Number.isFinite(pct) ? (pct / 100) * duration : 0;
            };
            window.__songTaps = 0;
            window.__songClockMax = 0;
            window.__countdownPhases = [];
            window.__countdownTaps = 0;
            let i = 0;
            let go = false;
            let active = true;
            const ticks = window.__lotrTicks?.get("transport:tick");
            const phaseNow = () => document.querySelector("[data-testid=song-countdown]")?.getAttribute("data-phase") ?? null;
            const recordPhase = () => {
              const phase = phaseNow();
              if (phase && window.__countdownPhases[window.__countdownPhases.length - 1] !== phase)
                window.__countdownPhases.push(phase);
              // If a slow frame skipped the short "Go!" display, a removed countdown also means it ended.
              if (phase === "go" || (!phase && window.__countdownPhases.length > 0)) go = true;
            };
            let latest = 0;
            const tick = () => {
              if (!active) return;
              recordPhase();
              // Do not send any note before the countdown reaches "go".
              if (!go) return;
              const now = ticks ? latest : clock();
              window.__songClockMax = Math.max(window.__songClockMax, now);
              if (now <= 0) return;
              while (i < notes.length && notes[i].t <= now) {
                const t = notes[i].t;
                const group = [];
                while (i < notes.length && Math.abs(notes[i].t - t) < 0.02) group.push(notes[i++].midi);
                const phase = phaseNow();
                if (phase && phase !== "go") window.__countdownTaps++;
                group.forEach((m, gi) => { if (press(m, true, gi + 1)) window.__songTaps++; });
                setTimeout(() => group.forEach((m, gi) => press(m, false, gi + 1)), 30);
              }
              if (i >= notes.length) cleanup();
            };
            const onTick = ({ seconds }) => {
              latest = seconds;
              tick();
            };
            const observer = new MutationObserver(() => {
              recordPhase();
              if (!ticks) tick();
            });
            const cleanup = () => {
              observer.disconnect();
              if (ticks) {
                const at = ticks.indexOf(onTick);
                if (at >= 0) ticks.splice(at, 1);
              }
              active = false;
            };
            window.__lotrCleanup?.();
            window.__lotrCleanup = cleanup;
            if (ticks) ticks.unshift(onTick);
            observer.observe(document.body, {
              subtree: true,
              attributes: true,
              attributeFilter: ["style", "data-phase"],
              childList: true,
            });
            const play = [...document.querySelectorAll("button.t-btn.primary")].find((b) => /^(Lecture|Play)$/.test(b.getAttribute("aria-label") || ""));
            play.click();
          }, { notes, duration });

          await waitForCountdown(page, 15000).catch(() => {});
          let shotDone = false;
          const started = Date.now();
          while (Date.now() - started < (duration + 15) * 1000) {
            if (await page.locator("[data-testid=hero-results]").count()) break;
            if (shotsDir && !shotDone && Date.now() - started > Math.min(16000, duration * 450)) {
              shotDone = true;
              await page.screenshot({ path: shotsDir + "/mid-song-" + s.id + "-" + tag + ".png" });
            }
            await page.waitForTimeout(250);
          }
          await page.waitForTimeout(1000);
        }
        const tally = await page.evaluate(() => ({
          open: !!document.querySelector("[data-testid=hero-results]"),
          accuracy: document.querySelector("[data-testid=victory-accuracy]")?.textContent ?? null,
          taps: window.__songTaps ?? 0,
          clock: window.__songClockMax ?? 0,
          phases: window.__countdownPhases ?? [],
          countdownTaps: window.__countdownTaps ?? 0,
          directClock: !!window.__lotrTicks,
        }));
        check(tag + ": " + s.id + " played to the end tally", tally.open, "taps " + tally.taps + "/" + notes.length + ", game clock " + tally.clock.toFixed(1) + " s");
        check(tag + ": " + s.id + " waits for the countdown before playing notes",
          tally.phases.includes("go") && tally.phases.some((p) => ["3", "2", "1"].includes(p)) &&
          tally.countdownTaps === 0 && tally.directClock,
          "phases " + tally.phases.join(",") + ", taps during countdown " + tally.countdownTaps);
        const acc = Number(String(tally.accuracy ?? "").replace(/[^0-9]/g, ""));
        check(tag + ": " + s.id + " game-clock notes hit (accuracy >= 80 %)", tally.open && tally.accuracy !== null && acc >= 80, "accuracy " + (tally.accuracy ?? "none"));
        if (opened) await toGrid(page);
      }
      check(tag + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
writeSync(1, "\n" + passed + "/" + (passed + failed) + " PASS\n");
process.exit(failed ? 1 : 0);
