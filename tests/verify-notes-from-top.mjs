// Early notes enter at the very top of the highway after every countdown.
// Usage: node tests/verify-notes-from-top.mjs <url> [--shots DIR] [--prefix NAME] [--quick]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const option = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const input = args.find((a) => a.startsWith("http"));
if (!input) {
  console.log("usage: node tests/verify-notes-from-top.mjs <url> [--shots DIR] [--prefix NAME] [--quick]");
  process.exit(2);
}
const base = input.endsWith("/") ? input : input + "/";
const shots = option("--shots");
const prefix = option("--prefix") || "after";
if (shots) mkdirSync(shots, { recursive: true });

// Fast and slow built-in songs of this game
const FAST = [
  { n: 1, id: "eternia" },
  { n: 40, id: "minuet-in-g-major" },
];
const SLOW = { n: 22, id: "silent-night" };

const cases = [];
for (const [width, height] of [[1340, 800], [1920, 1080]]) {
  cases.push({ ...FAST[0], width, height, speed: 100, mode: "play" });
  cases.push({ ...FAST[1], width, height, speed: 100, mode: "demo" });
  cases.push({ ...SLOW, width, height, speed: 100, mode: "play" });
}
if (!args.includes("--quick")) {
  cases.push({ ...FAST[0], width: 1340, height: 800, speed: 75, mode: "play" });
  cases.push({ ...SLOW, width: 1920, height: 1080, speed: 50, mode: "demo" });
}

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
};
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
const PLAY = 'button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play], button.t-btn.primary[aria-label="Resume playback"], button.t-btn.primary[aria-label^="Reprendre"]';

async function dismiss(page, wait = 0) {
  const ok = page.locator("[data-testid=pss-recommend-ok]");
  if (wait) await ok.waitFor({ state: "visible", timeout: wait }).catch(() => undefined);
  if (await ok.count()) await ok.click();
}

function install() {
  const t = { recording: false, seen: {}, last: 0, goAt: null, frames: 0, movedDuring: false, started: performance.now(), phaseTimes: [] };
  window.__top = t;
  let renderer = null;
  const find = () => {
    for (const c of document.querySelectorAll("canvas")) {
      for (const k of Object.keys(c)) {
        if (!k.startsWith("__reactFiber")) continue;
        let f = c[k];
        for (let i = 0; f && i < 15; i++, f = f.return) {
          let h = f.memoizedState;
          for (let j = 0; h && j < 80; j++, h = h.next) {
            const v = h.memoizedState;
            for (const x of [v, v && v.current]) {
              if (x && typeof x === "object" && x.app && x.active instanceof Map) return x;
            }
          }
        }
      }
    }
    return null;
  };
  const frame = () => {
    if (t.recording) {
      const now = performance.now();
      // The still preview before starting is not part of the song's start.
      if (!t.began) {
        const lead = [...document.querySelectorAll("[data-lead-in]")].some((e) => e.getAttribute("data-lead-in") === "countdown");
        if (lead || document.querySelector('[data-testid="song-countdown"]')) t.began = true;
      }
      if (!t.began) {
        requestAnimationFrame(frame);
        return;
      }
      if (!renderer || renderer.app?.renderer === null || !renderer.app) renderer = find();
      const phase = document.querySelector('[data-testid="song-countdown"]')?.getAttribute("data-phase") ?? null;
      if (phase === "go" && t.goAt === null) t.goAt = now;
      if (renderer && renderer._initialized) {
        t.frames++;
        const dt = t.last ? now - t.last : 16;
        const height = renderer.opts.height;
        for (const [id, b] of renderer.active) {
          if (!b.note || !b.container.visible) continue;
          const top = b.container.y;
          const bottom = top + b.barHeight;
          if (bottom <= 0 || top >= height) continue;
          if (!t.seen[id]) {
            t.seen[id] = {
              start: b.note.startSeconds,
              top: Math.round(top * 10) / 10,
              bottom: Math.round(bottom * 10) / 10,
              at: Math.round(now - t.started),
              phase,
              tolerance: Math.round(Math.max(8, (height / renderer.opts.viewportSeconds) * (dt / 1000) * 2 + 6)),
            };
          }
          const s = t.seen[id];
          if (phase && phase !== "go" && bottom - s.bottom > 20) t.movedDuring = true;
          if (s.landed === undefined && bottom >= height - 4 - 3) {
            s.landed = Math.round(now - t.started);
          }
          if (s.landed !== undefined && t.goAt !== null) {
            s.landedAfterGo = Math.round(s.landed - (t.goAt - t.started));
          }
        }
      }
      t.last = now;
      t.firstStart = Math.min(...Object.values(t.seen).map((s) => s.start));
      if (t.goAt !== null) {
        const firsts = Object.values(t.seen).filter((s) => Math.abs(s.start - t.firstStart) < 0.02);
        const doneByLanding = firsts.length > 0 && firsts.every((s) => s.landed !== undefined) && now - t.goAt > 1200;
        if (doneByLanding || now - t.goAt > 14000) t.done = true;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  new MutationObserver(() => {
    if (!t.recording) return;
    const phase = document.querySelector('[data-testid="song-countdown"]')?.getAttribute("data-phase") ?? null;
    if (phase && (t.phaseTimes.length === 0 || t.phaseTimes[t.phaseTimes.length - 1].phase !== phase)) {
      const now = performance.now();
      t.phaseTimes.push({ phase, at: now - t.started });
      if (phase === "go" && t.goAt === null) t.goAt = now;
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-phase"] });
}

async function run(c, index) {
  const name = "#" + c.n + " " + c.id + " " + c.width + "x" + c.height + " " + c.speed + "% " + c.mode;
  const ctx = await browser.newContext({ viewport: { width: c.width, height: c.height }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    await ctx.addInitScript(install);
    await page.goto(base + "?lang=fr", { waitUntil: "load" });
    await page.locator('[data-testid="start-song-picker"] [data-song-id="' + c.id + '"]').click();
    await dismiss(page, base.includes("piano-hero-37-black") ? 5000 : 0);
    await page.waitForTimeout(800);
    const pause = page.locator('button.t-btn.primary[aria-label="Pause"]');
    if (await pause.count()) await pause.first().click();
    await page.waitForTimeout(200);
    if (c.mode === "demo") await page.locator("[data-testid=hero-mode-listen]").click();
    const speed = page.locator("[data-testid=practice-speed]");
    for (let i = 0; i < 3; i++) {
      const label = (await speed.getAttribute("aria-label")) || "";
      if (label.includes("Vitesse " + c.speed + "%")) break;
      await speed.click();
    }
    await page.evaluate(() => {
      const t = window.__top;
      t.seen = {}; t.last = 0; t.goAt = null; t.frames = 0; t.movedDuring = false;
      t.started = performance.now(); t.phaseTimes = []; t.done = false; t.began = false; t.recording = true;
    });
    await page.locator(PLAY).first().click();

    if (shots && (index === 0 || index === 3)) {
      await page.waitForTimeout(4000);
      await page.screenshot({ path: shots + "/" + prefix + "-notes-countdown-" + c.width + "x" + c.height + ".png" });
    }
    await page.waitForFunction(() => window.__top.done, null, { timeout: 30000 }).catch(() => undefined);
    const data = await page.evaluate(() => {
      const t = window.__top;
      t.recording = false;
      return { notes: Object.values(t.seen), frames: t.frames, movedDuring: t.movedDuring, phases: t.phaseTimes, go: t.goAt === null ? null : Math.round(t.goAt - t.started), done: !!t.done };
    });
    const notes = data.notes.sort((a, b) => a.start - b.start);
    // Notes fall downward: the lower edge enters first. The upper part must still be above the highway.
    const bad = notes.filter((n) => n.top > n.tolerance || n.bottom > n.tolerance);
    check(name + " early notes enter at the top", notes.length > 0 && bad.length === 0,
      notes.length + " notes, " + bad.length + " mid-highway; first " + JSON.stringify((bad.length ? bad : notes).slice(0, 3)));
    const p = data.phases;
    const d = [0, 1, 2].map((i) => (p[i] && p[i + 1] ? Math.round(p[i + 1].at - p[i].at) : null));
    check(name + " countdown 2 s per number", p.map((x) => x.phase).join(",") === "3,2,1,go" && d.every((v) => v !== null && Math.abs(v - 2000) <= 150),
      JSON.stringify({ leadIn: p[0] ? Math.round(p[0].at) : null, intervals: d }));
    const first = notes.filter((n) => notes.length && Math.abs(n.start - notes[0].start) < 0.02);
    const expected = (n) => (n.start / (c.speed / 100)) * 1000;
    check(name + " first note lands on time", first.length > 0 && first.every((n) =>
      n.landedAfterGo !== null && n.landedAfterGo !== undefined && n.landedAfterGo >= expected(n) - 200 && n.landedAfterGo <= expected(n) + 400),
      JSON.stringify(first.slice(0, 2).map((n) => ({ start: n.start, landedAfterGo: n.landedAfterGo }))));
    check(name + " movement during countdown", data.movedDuring);
    check(name + " 0 console errors", errors.length === 0, errors.join(" | "));
  } catch (e) {
    check(name, false, String(e).split("\n")[0]);
  } finally {
    await ctx.close();
  }
}

try {
  const queue = cases.map((c, i) => ({ c, i }));
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const { c, i } = queue.shift();
      await run(c, i);
    }
  }));
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(failed ? "RESULT FAIL " + failed : "RESULT PASS");
process.exit(failed ? 1 : 0);
