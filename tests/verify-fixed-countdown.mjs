// Fixed countdown: 3, 2, 1 last 2 s each (6 s total), whatever the song tempo or playback speed.
// Usage: node tests/verify-fixed-countdown.mjs <url> [--shots DIR] [--prefix NAME]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const option = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const input = args.find((a) => a.startsWith("http"));
if (!input) {
  console.log("usage: node tests/verify-fixed-countdown.mjs <url> [--shots DIR] [--prefix NAME]");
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
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 170000);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

function install() {
  const f = { phases: [], clocks: [], clicks: [], recording: false };
  window.__fixed = f;
  const clock = () => {
    const s = document.querySelector('[role="slider"]');
    const el = s ? [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
    return el ? parseFloat(el.style.width) || 0 : 0;
  };
  f.clock = clock;
  const sample = () => {
    if (!f.recording) return;
    const now = performance.now();
    const phase = document.querySelector('[data-testid="song-countdown"]')?.getAttribute("data-phase") ?? null;
    const last = f.phases[f.phases.length - 1];
    if (phase && (!last || last.phase !== phase)) {
      const entry = { phase, at: now, clock: clock() };
      f.phases.push(entry);
      if (phase === "3") {
        const badge = document.querySelector('[data-testid="song-countdown"] .song-countdown-badge');
        entry.animation = badge ? getComputedStyle(badge).animationName : "";
      }
    }
    const c = clock();
    if (c > 0 && f.phases.length && !f.moved) f.moved = { at: now, clock: c };
    if (f.phases.length && phase && phase !== "go") f.clocks.push(c);
  };
  new MutationObserver(sample).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-phase", "style"] });
  const frame = () => { sample(); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);

  const frequencies = new WeakMap();
  const start = OscillatorNode.prototype.start;
  const set = AudioParam.prototype.setValueAtTime;
  const owners = new WeakMap();
  const create = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function (...a) {
    const o = create.apply(this, a);
    owners.set(o.frequency, o);
    return o;
  };
  AudioParam.prototype.setValueAtTime = function (v, t) {
    const o = owners.get(this);
    if (o) frequencies.set(o, v);
    return set.call(this, v, t);
  };
  OscillatorNode.prototype.start = function (...a) {
    const hz = frequencies.get(this) || 0;
    if (f.recording && ((hz > 850 && hz < 890) || (hz > 1140 && hz < 1190))) f.clicks.push({ at: performance.now(), hz });
    return start.apply(this, a);
  };
}

const PLAY = 'button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play], button.t-btn.primary[aria-label="Resume playback"], button.t-btn.primary[aria-label^="Reprendre"]';

const cases = [
  { n: 1, bpm: 130, id: "eternia", speed: 100, mode: "play" },
  { n: 1, bpm: 130, id: "eternia", speed: 75, mode: "demo" },
  { n: 22, bpm: 60, id: "silent-night", speed: 100, mode: "play" },
  { n: 22, bpm: 60, id: "silent-night", speed: 75, mode: "play", reduced: true },
];

async function run(c) {
  const name = "#" + c.n + " " + c.bpm + " BPM " + c.speed + "% " + c.mode + (c.reduced ? " reduced-motion" : "");
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 800 },
    serviceWorkers: "block",
    reducedMotion: c.reduced ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    await ctx.addInitScript(install);
    await page.goto(base + "?lang=fr", { waitUntil: "load" });
    await page.locator('[data-testid="start-song-picker"] [data-song-id="' + c.id + '"]').click();
    await page.waitForTimeout(800);

    // Stop the countdown started by opening the song, and return to the beginning.
    const pause = page.locator('button.t-btn.primary[aria-label="Pause"]');
    if (await pause.count()) await pause.first().click();
    await page.waitForTimeout(300);

    if (c.mode === "demo") await page.locator("[data-testid=hero-mode-listen]").click();
    if (c.speed !== 100) await page.locator("[data-testid=practice-speed]").click();
    const speedText = await page.locator("[data-testid=practice-speed]").getAttribute("aria-label");
    check(name + " speed selected", (speedText || "").includes(c.speed + "%"), speedText || "");

    await page.evaluate(() => {
      const f = window.__fixed;
      f.phases = []; f.clocks = []; f.clicks = []; f.moved = null; f.recording = true;
    });
    const play = page.locator(PLAY).first();
    await play.click();
    await page.waitForFunction(() => window.__fixed.moved && window.__fixed.phases.some((p) => p.phase === "go"), null, { timeout: 12000 }).catch(() => undefined);
    const data = await page.evaluate(() => {
      const f = window.__fixed;
      f.recording = false;
      return { phases: f.phases, clocks: f.clocks, clicks: f.clicks, moved: f.moved, clock: f.clock() };
    });
    const p = data.phases;
    const animation = p[0]?.animation || "";
    const seq = p.map((x) => x.phase).join(",");
    const d = [0, 1, 2].map((i) => (p[i + 1] ? Math.round(p[i + 1].at - p[i].at) : null));
    const total = p[3] ? Math.round(p[3].at - p[0].at) : null;
    check(name + " each number 2000 ms ±100", seq === "3,2,1,go" && d.every((v) => v !== null && Math.abs(v - 2000) <= 100), "phases " + seq + "; ms " + JSON.stringify(d));
    check(name + " total 6000 ms ±100", total !== null && Math.abs(total - 6000) <= 100, String(total));
    check(name + " clock held at 0, then starts at 0",
      p.length >= 4 && p.every((x) => x.clock === 0) && data.clocks.every((v) => v === 0) &&
      !!data.moved && data.moved.at >= p[3].at - 20 && data.moved.at - p[3].at < 500 && data.moved.clock < 1,
      JSON.stringify({ atPhases: p.map((x) => x.clock), during: [...new Set(data.clocks)].slice(0, 5), movedAfterGo: data.moved && p[3] ? Math.round(data.moved.at - p[3].at) : null, firstClock: data.moved?.clock }));
    const offsets = data.clicks.map((x, i) => (p[i] ? Math.round(x.at - p[i].at) : null));
    check(name + " clicks on each number and Go", data.clicks.length === 4 && offsets.every((v) => v !== null && Math.abs(v) <= 100),
      "click offsets " + JSON.stringify(offsets));
    if (c.reduced) check(name + " no animation", animation === "none", animation);
    else check(name + " keeps animation", animation === "song-countdown-pop", animation);
    check(name + " 0 console errors", errors.length === 0, errors.join(" | "));
  } catch (e) {
    check(name, false, String(e).split("\n")[0]);
  } finally {
    await ctx.close();
  }
}

try {
  await Promise.all(cases.map(run));
  if (shots) {
    for (const [width, height] of [[1340, 800], [1920, 1080]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block" });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      try {
        await page.goto(base + "?lang=fr", { waitUntil: "load" });
        await page.locator('[data-testid="start-song-picker"] [data-song-id="silent-night"]').click();
        await page.waitForTimeout(800);
        const pause = page.locator('button.t-btn.primary[aria-label="Pause"]');
        if (await pause.count()) await pause.first().click();
        await page.locator(PLAY).first().click();
        await page.locator('[data-testid="song-countdown"][data-phase="3"]').waitFor({ timeout: 10000 });
        await page.waitForTimeout(400);
        await page.screenshot({ path: shots + "/" + prefix + "-countdown-" + width + "x" + height + ".png" });
        check(width + "x" + height + " countdown screenshot: 0 console errors", errors.length === 0, errors.join(" | "));
      } catch (e) {
        check(width + "x" + height + " countdown screenshot", false, String(e).split("\n")[0]);
      } finally {
        await ctx.close();
      }
    }
  }
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(failed ? "RESULT FAIL " + failed : "RESULT PASS");
process.exit(failed ? 1 : 0);
