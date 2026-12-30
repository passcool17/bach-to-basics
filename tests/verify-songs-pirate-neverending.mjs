#!/usr/bin/env node
// Piano Hero 37 - two new beginner songs: "He's a Pirate" and "The NeverEnding Story" (Playwright, headless Chrome).
//
//   node tests/verify-songs-pirate-neverending.mjs [url] [--shots DIR]
//
// Default url: http://localhost:18863/bach-to-basics/ . Pass the live URL to check production.
// At 915x412 (S20 FE landscape) and 1340x800 (Tab A11+), in French and English:
//   - both songs are listed on the home song grid (very easy), with their .mid and .musicxml served
//   - every note of both files is within C2-C5 (MIDI 36-72), both hands present, 30-60 s long
//   - each song opens, plays, notes can be hit on the on-screen keys, and the end tally shows
//   - 0 console errors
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
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
}

const SONGS = [
  { id: "hes-a-pirate-v2", title: "He's a Pirate" },
  { id: "neverending-story-v2", title: "The NeverEnding Story" },
  { id: "hes-a-pirate-facile", title: "He's a Pirate (Facile)" },
  { id: "neverending-story-facile", title: "The NeverEnding Story (Facile)" },
  { id: "hes-a-pirate-intermediaire", title: "He's a Pirate (Intermédiaire)" },
  { id: "neverending-story-intermediaire", title: "The NeverEnding Story (Intermédiaire)" },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

async function toGrid(page) {
  if (await page.locator(".builtin-songs > button").count()) return;
  // End tally: its Home button goes back to the song grid.
  const tallyHome = page.locator("[data-testid=hero-home]");
  if (await tallyHome.count()) {
    await tallyHome.first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
  if (await page.locator(".builtin-songs > button").count()) return;
  // A remembered song reopens in practice: the "Songs" button of the song switcher shows the grid.
  const songs = page.locator("[data-testid=song-switcher] button").filter({ hasText: /^(Songs|Chansons|Morceaux)$/ });
  if (await songs.count()) {
    await songs.first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
  await page.locator(".builtin-songs > button").first().waitFor({ timeout: 15000 }).catch(() => {});
}

async function openHome(lang, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      const key = "piano-hero-records";
      const cur = JSON.parse(localStorage.getItem(key) || "{}");
      cur["hes-a-pirate"] = { stars: 3, score: 9999 };
      cur["neverending-story"] = { stars: 3, score: 8888 };
      localStorage.setItem(key, JSON.stringify(cur));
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
  await page.waitForTimeout(1500);
  await toGrid(page);
  return { ctx, page, errors };
}

async function keyPos(page) {
  const kb = await page.locator("[data-piano-keyboard]").boundingBox();
  const st = JSON.parse((await page.locator("[data-piano-keyboard]").getAttribute("data-stickers")) || "null");
  return (midi) => {
    const k = st?.keys?.find((q) => q.midi === midi);
    if (!k || !kb) return null;
    const black = k.label.includes("#");
    return { x: kb.x + k.key.x + k.key.w / 2, y: black ? kb.y + 8 : kb.y + kb.height - 6 };
  };
}

async function tap(page, p) {
  if (!p) return;
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(35);
  await page.mouse.up();
}

const VIEWPORTS = [
  [915, 412],
  [1340, 800],
];

for (const vp of VIEWPORTS) {
  for (const lang of ["fr", "en"]) {
    const tag = vp.join("x") + "-" + lang;
    const songs = SONGS.map((s) => ({
      ...s,
      title: lang === "en" ? s.title.replace("(Facile)", "(Easy)").replace("(Intermédiaire)", "(Intermediate)") : s.title,
    }));
    const { ctx, page, errors } = await openHome(lang, vp);
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll(".builtin-songs > button")].map((b) => ({
        id: b.getAttribute("data-song-id"),
        text: b.textContent.replace(/\s+/g, " ").trim(),
      }))
    );
    check(tag + ": home lists the built-in songs", cards.length >= 43, cards.length + " cards");
    const before = cards.filter((c) => ["hes-a-pirate-v2","neverending-story-v2","hes-a-pirate-facile","neverending-story-facile"].includes(c.id));
    const oldIds = cards.some((c) => c.id === "hes-a-pirate" || c.id === "neverending-story");
    check(tag + ": before playing, old ids absent and no stale best 9999/8888 on the four songs", !oldIds && before.length === 4 && before.every((c) => !c.text.includes("9999") && !c.text.includes("8888") && !/Record|Best/.test(c.text)), before.map((c) => c.text).join(" | "));
    for (const s of songs) {
      const card = cards.find((c) => c.id === s.id);
      check(tag + ": song list shows " + s.title, !!card && card.text.includes(s.title), card ? card.text : "missing");
    }
    if (shotsDir && vp[0] === 915) {
      const first = page.locator('.builtin-songs > button[data-song-id="hes-a-pirate-v2"]');
      if (await first.count()) await first.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(300);
      await page.screenshot({ path: shotsDir + "/song-list-" + tag + ".png" });
    }

    for (const s of songs) {
      const base = url.endsWith("/") ? url : url + "/";
      let notes = [];
      let info = "";
      try {
        const mid = await fetch(base + "songs/" + s.id + ".mid");
        const xml = await fetch(base + "songs/" + s.id + ".musicxml");
        check(tag + ": " + s.id + " .mid and .musicxml served", mid.ok && xml.ok, "mid " + mid.status + ", xml " + xml.status);
        if (mid.ok) {
          const m = new Midi(Buffer.from(await mid.arrayBuffer()));
          const tracks = m.tracks.filter((t) => t.notes.length);
          notes = m.tracks.flatMap((t) => t.notes.map((n) => ({ midi: n.midi, t: n.time }))).sort((a, b) => a.t - b.t);
          const lo = Math.min(...notes.map((n) => n.midi));
          const hi = Math.max(...notes.map((n) => n.midi));
          info = notes.length + " notes, MIDI " + lo + "-" + hi + ", " + m.duration.toFixed(1) + " s, " + tracks.length + " tracks";
          check(tag + ": " + s.id + " all notes within C2-C5", notes.length > 10 && lo >= 36 && hi <= 72, info);
          check(tag + ": " + s.id + " both hands, 30-60 s", tracks.length === 2 && m.duration >= 30 && m.duration <= 60, info);
        } else {
          check(tag + ": " + s.id + " all notes within C2-C5", false, "no midi");
        }
        if (xml.ok) {
          const text = await xml.text();
          const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
          const xs = [...text.matchAll(/<pitch>([\s\S]*?)<\/pitch>/g)].map(([, p]) => {
            const get = (t) => p.match(new RegExp("<" + t + ">([^<]+)<"))?.[1];
            return 12 * (Number(get("octave")) + 1) + step[get("step")] + Number(get("alter") ?? 0);
          });
          check(
            tag + ": " + s.id + " sheet notes within C2-C5 and two staves",
            xs.length > 10 && Math.min(...xs) >= 36 && Math.max(...xs) <= 72 && text.includes("<staves>2</staves>"),
            xs.length + " written notes, MIDI " + Math.min(...xs) + "-" + Math.max(...xs)
          );
        }
      } catch (e) {
        check(tag + ": " + s.id + " files readable", false, String(e));
      }

      // Open the song from the grid
      await toGrid(page);
      const btn = page.locator('.builtin-songs > button[data-song-id="' + s.id + '"]');
      let opened = false;
      if (await btn.count()) {
        await btn.scrollIntoViewIfNeeded().catch(() => {});
        await btn.click();
        await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 15000 }).catch(() => {});
        opened = (await page.locator("[data-testid=hero-hud]").count()) > 0;
      }
      const shownTitle = await page.evaluate(() => document.body.innerText);
      check(tag + ": " + s.id + " opens in practice", opened && shownTitle.includes(s.title), opened ? "hud shown" : "not opened");

      let hits = 0;
      if (opened && notes.length) {
        // In-page timed events: the notes are pressed by PointerEvents dispatched inside the page,
        // scheduled on the page clock from the Play click, with notes starting together pressed together.
        // (Playwright mouse taps land late, see QA report 2026-12-29.)
        await page.evaluate(async (notes) => {
          const el = document.querySelector("[data-piano-keyboard]");
          const kb = el.getBoundingClientRect();
          const st = JSON.parse(el.getAttribute("data-stickers") || "null");
          const canvas = el.querySelector("canvas");
          const press = (midi, down, pid = 1) => {
            const k = st?.keys?.find((q) => q.midi === midi);
            if (!k) return;
            const black = k.label.includes("#");
            const x = kb.x + k.key.x + k.key.w / 2;
            const y = black ? kb.y + 8 : kb.y + kb.height - 6;
            const target = document.elementFromPoint(x, y) || canvas;
            const opt = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: pid, pointerType: "mouse", isPrimary: pid === 1 };
            if (down) {
              target.dispatchEvent(new PointerEvent("pointermove", { ...opt, buttons: 0 }));
              target.dispatchEvent(new PointerEvent("pointerdown", { ...opt, buttons: 1, button: 0 }));
            } else target.dispatchEvent(new PointerEvent("pointerup", { ...opt, buttons: 0, button: 0 }));
          };
          window.__songTaps = 0;
          const btn = [...document.querySelectorAll("button.t-btn.primary")].find((b) => /^(Lecture|Play)$/.test(b.getAttribute("aria-label") || ""));
          btn.click();
          // Live first load can ignore presses until playback actually starts.
          // Wait until the Pause button is shown, then start the note clock.
          const waitStart = performance.now();
          while (!document.querySelector('button[aria-label="Pause"]') && performance.now() - waitStart < 4000) {
            await new Promise((r) => setTimeout(r, 20));
          }
          const countdownStart = performance.now();
          while (
            performance.now() - countdownStart < 12000 &&
            (() => {
              const cd = document.querySelector("[data-testid=song-countdown]");
              return !cd || cd.getAttribute("data-phase") !== "go";
            })()
          ) {
            await new Promise((r) => setTimeout(r, 10));
          }

          const tick = () => {
            const el2 = (performance.now() - t0) / 1000;
            while (i < notes.length && notes[i].t <= el2 + 0.01) {
              const t = notes[i].t;
              const group = [];
              while (i < notes.length && Math.abs(notes[i].t - t) < 0.02) group.push(notes[i++].midi);
              group.forEach((m, gi) => press(m, true, gi + 1));
              window.__songTaps += group.length;
              setTimeout(() => { group.forEach((m, gi) => press(m, false, gi + 1)); }, 40);
            }
            if (i < notes.length) setTimeout(tick, 4);
          };
          tick();
        }, notes);
        hits = notes.length;
        let shotDone = false;
        const t0 = Date.now();
        while (Date.now() - t0 < 90000) {
          if (await page.locator("[data-testid=hero-results]").count()) break;
          if (shotsDir && !shotDone && vp[0] === 915 && Date.now() - t0 > 12000) {
            shotDone = true;
            await page.screenshot({ path: shotsDir + "/mid-song-" + s.id + "-" + tag + ".png" });
          }
          await page.waitForTimeout(200);
        }
        hits = await page.evaluate(() => window.__songTaps ?? 0);
        if (shotsDir && !shotDone && vp[0] === 915) await page.screenshot({ path: shotsDir + "/mid-song-" + s.id + "-" + tag + ".png" });
        await page.locator("[data-testid=hero-results]").waitFor({ timeout: 75000 }).catch(() => {});
        await page.waitForTimeout(1800);
      }
      const tally = await page.evaluate(() => {
        const q = (id) => document.querySelector("[data-testid=" + id + "]");
        const sc = q("hero-results-score");
        return {
          open: !!q("hero-results"),
          score: sc?.textContent ?? null,
          target: sc?.getAttribute("data-target") ?? null,
          accuracy: q("victory-accuracy")?.textContent ?? null,
          text: q("hero-results")?.textContent?.replace(/\s+/g, " ").slice(0, 160) ?? null,
        };
      });
      check(tag + ": " + s.id + " played to the end, end tally showing", tally.open, "taps " + hits + ", score " + tally.score + "/" + tally.target + ", " + (tally.accuracy ?? ""));
      const acc = Number(String(tally.accuracy ?? "").replace(/[^0-9]/g, ""));
      check(tag + ": " + s.id + " in-page timed notes are judged as hits (accuracy >= 80 %)", tally.open && acc >= 80, "accuracy " + (tally.accuracy ?? "none"));
      if (shotsDir && vp[0] === 915) await page.screenshot({ path: shotsDir + "/end-" + s.id + "-" + tag + ".png" });

      // Back to the song grid for the next song
      await toGrid(page);
    }
    const stale = await page.evaluate(() => {
      const read = (id) => document.querySelector('.builtin-songs > button[data-song-id="' + id + '"]')?.textContent?.replace(/\s+/g, " ").trim() ?? "";
      return {
        pirate: read("hes-a-pirate-v2"),
        never: read("neverending-story-v2"),
        oldPirate: !!document.querySelector('.builtin-songs > button[data-song-id="hes-a-pirate"]'),
        oldNever: !!document.querySelector('.builtin-songs > button[data-song-id="neverending-story"]'),
      };
    });
    check(tag + ": old song ids are gone from the list", !stale.oldPirate && !stale.oldNever, JSON.stringify(stale));
    check(tag + ": replaced songs do not show the stale old best scores", !stale.pirate.includes("9999") && !stale.never.includes("8888"), stale.pirate + " | " + stale.never);
    check(tag + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log("\n" + (results.length - failed.length) + "/" + results.length + " PASS");
process.exit(failed.length ? 1 : 0);

          const tick = () => {
            const el2 = (performance.now() - t0) / 1000;
            while (i < notes.length && notes[i].t <= el2 + 0.01) {
              const t = notes[i].t;
              const group = [];
              while (i < notes.length && Math.abs(notes[i].t - t) < 0.02) group.push(notes[i++].midi);
              group.forEach((m, gi) => press(m, true, gi + 1));
              window.__songTaps += group.length;
              setTimeout(() => { group.forEach((m, gi) => press(m, false, gi + 1)); }, 40);
            }
            if (i < notes.length) setTimeout(tick, 4);
          };
          tick();
        }, notes);
        hits = notes.length;
        let shotDone = false;
        const t0 = Date.now();
        while (Date.now() - t0 < 90000) {
          if (await page.locator("[data-testid=hero-results]").count()) break;
          if (shotsDir && !shotDone && vp[0] === 915 && Date.now() - t0 > 12000) {
            shotDone = true;
            await page.screenshot({ path: shotsDir + "/mid-song-" + s.id + "-" + tag + ".png" });
          }
          await page.waitForTimeout(200);
        }
        hits = await page.evaluate(() => window.__songTaps ?? 0);
        if (shotsDir && !shotDone && vp[0] === 915) await page.screenshot({ path: shotsDir + "/mid-song-" + s.id + "-" + tag + ".png" });
        await page.locator("[data-testid=hero-results]").waitFor({ timeout: 75000 }).catch(() => {});
        await page.waitForTimeout(1800);
      }
      const tally = await page.evaluate(() => {
        const q = (id) => document.querySelector("[data-testid=" + id + "]");
        const sc = q("hero-results-score");
        return {
          open: !!q("hero-results"),
          score: sc?.textContent ?? null,
          target: sc?.getAttribute("data-target") ?? null,
          accuracy: q("victory-accuracy")?.textContent ?? null,
          text: q("hero-results")?.textContent?.replace(/\s+/g, " ").slice(0, 160) ?? null,
        };
      });
      check(tag + ": " + s.id + " played to the end, end tally showing", tally.open, "taps " + hits + ", score " + tally.score + "/" + tally.target + ", " + (tally.accuracy ?? ""));
      const acc = Number(String(tally.accuracy ?? "").replace(/[^0-9]/g, ""));
      check(tag + ": " + s.id + " in-page timed notes are judged as hits (accuracy >= 80 %)", tally.open && acc >= 80, "accuracy " + (tally.accuracy ?? "none"));
      if (shotsDir && vp[0] === 915) await page.screenshot({ path: shotsDir + "/end-" + s.id + "-" + tag + ".png" });

      // Back to the song grid for the next song
      await toGrid(page);
    }
    const stale = await page.evaluate(() => {
      const read = (id) => document.querySelector('.builtin-songs > button[data-song-id="' + id + '"]')?.textContent?.replace(/\s+/g, " ").trim() ?? "";
      return {
        pirate: read("hes-a-pirate-v2"),
        never: read("neverending-story-v2"),
        oldPirate: !!document.querySelector('.builtin-songs > button[data-song-id="hes-a-pirate"]'),
        oldNever: !!document.querySelector('.builtin-songs > button[data-song-id="neverending-story"]'),
      };
    });
    check(tag + ": old song ids are gone from the list", !stale.oldPirate && !stale.oldNever, JSON.stringify(stale));
    check(tag + ": replaced songs do not show the stale old best scores", !stale.pirate.includes("9999") && !stale.never.includes("8888"), stale.pirate + " | " + stale.never);
    check(tag + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log("\n" + (results.length - failed.length) + "/" + results.length + " PASS");
process.exit(failed.length ? 1 : 0);
