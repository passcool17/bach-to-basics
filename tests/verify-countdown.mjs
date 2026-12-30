// Countdown before songs: 3, 2, 1, Go! (Dec 30, 2026).
// Usage: node tests/verify-countdown.mjs [url] [--shots DIR]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync, writeSync } from "node:fs";

const args = process.argv.slice(2);
const si = args.indexOf("--shots");
const shots = si >= 0 ? args[si + 1] : null;
const url = args.find((a, i) => !a.startsWith("--") && (si < 0 || i !== si + 1)) || "http://127.0.0.1:18871/bach-to-basics/";
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  ok ? pass++ : fail++;
  writeSync(1, (ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "") + "\n");
}
const guard = setTimeout(() => { writeSync(1, "FAIL global timeout\n"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const PLAY = 'button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play], button.t-btn.primary[aria-label="Resume playback"], button.t-btn.primary[aria-label^="Reprendre"]';
const DURATION = 33.7125;
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -120);
const r1 = (x) => Math.round(x * 10) / 10;

function install() {
  const clock = () => {
    const s = document.querySelector('[role="slider"]');
    const f = s ? [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute")) : null;
    return f ? parseFloat(f.style.width) || 0 : 0;
  };
  const score = () => ({
    score: Number(document.querySelector("[data-testid=hero-score]")?.getAttribute("data-score") ?? 0),
    streak: Number((document.querySelector("[data-testid=hero-streak]")?.textContent || "0").replace(/[^0-9]/g, "")),
    pops: [...document.querySelectorAll(".hero-pop.is-on")].map((e) => e.textContent).join(","),
    grade: document.querySelector("[data-testid=hero-feedback]")?.textContent || "",
  });
  const press = (midi) => {
    const kbEl = document.querySelector("[data-piano-keyboard]");
    const kb = kbEl.getBoundingClientRect();
    const st = JSON.parse(kbEl.getAttribute("data-stickers") || "null");
    const k = st.keys.find((q) => q.midi === midi);
    const x = kb.x + k.key.x + k.key.w / 2;
    const y = k.label.includes("#") ? kb.y + 8 : kb.y + kb.height - 6;
    const canvas = kbEl.querySelector("canvas");
    const ev = (type, buttons) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons }));
    ev("pointerover", 0);
    ev("pointerdown", 1, 1);
    setTimeout(() => ev("pointerup", 0), 60);
  };
  const t = { clock, score, press, seq: [], frames: [], audio: [], clicks: 0, recording: false, pressDuring: false, presses: [], during: null, goAt: 0 };
  window.__cd = t;
  let prev = null;
  const sample = () => {
    const el = document.querySelector("[data-testid=song-countdown]");
    const now = performance.now();
    const text = el ? (el.querySelector("[data-countdown-value]") || el).textContent.trim() : "";
    if (el && text !== prev) {
      const value = el.querySelector("[data-countdown-value]") || el;
      const cs = getComputedStyle(value);
      const animated = [el, ...el.querySelectorAll("*")].flatMap((n) => {
        const c = getComputedStyle(n);
        const list = n.getAnimations().map((a) => a.animationName || a.transitionProperty || "animation");
        if (c.animationName !== "none" && parseFloat(c.animationDuration) > 0) list.push(c.animationName);
        if (c.transform !== "none") list.push("transform " + c.transform);
        return list;
      });
      const r = (el.querySelector(".song-countdown-badge") || el).getBoundingClientRect();
      const kb = document.querySelector("[data-piano-keyboard]")?.getBoundingClientRect();
      t.seq.push({ text, phase: el.getAttribute("data-phase"), at: now, clock: clock(), font: parseFloat(cs.fontSize), animated, rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, kbTop: kb?.top, beatMs: Number(el.getAttribute("data-beat-ms") || 0) });
    }
    prev = el ? text : null;
    if (t.recording && el && el.getAttribute("data-phase") !== "go") {
      const phase = el.getAttribute("data-phase");
      if (t.pressDuring) {
        for (const [p, midi] of [["3", 60], ["2", 61]]) {
          if (phase === p && !t.presses.includes(p)) {
            t.presses.push(p);
            press(midi);
          }
        }
      }
      t.frames.push({ now, clock: clock(), ...score() });
      t.during = score();
    }
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
  // Capture the final mix of every AudioContext.
  const orig = AudioNode.prototype.connect;
  const taps = new WeakMap();
  AudioNode.prototype.connect = function (dest, ...rest) {
    const result = orig.call(this, dest, ...rest);
    try {
      const ctx = this.context;
      if (dest && dest === ctx.destination && !(this instanceof ScriptProcessorNode) && !this.__cdTap && typeof AudioContext !== "undefined" && ctx instanceof AudioContext) {
        let tap = taps.get(ctx);
        if (!tap) {
          const input = ctx.createGain();
          tap = input;
          taps.set(ctx, input);
          const sp = ctx.createScriptProcessor(2048, 2, 2);
          const silent = ctx.createGain();
          silent.gain.value = 0;
          silent.__cdTap = true;
          orig.call(input, sp);
          orig.call(sp, silent);
          orig.call(silent, ctx.destination);
          sp.onaudioprocess = (e) => {
            let peak = 0, sum = 0;
            const n = e.inputBuffer.length;
            for (let ch = 0; ch < 2; ch++) {
              const d = e.inputBuffer.getChannelData(ch);
              for (let i = 0; i < n; i++) {
                const v = Math.abs(d[i]);
                if (v > peak) peak = v;
                sum += v * v;
              }
            }
            const el = document.querySelector("[data-testid=song-countdown]");
            t.audio.push({ at: performance.now(), peak, rms: Math.sqrt(sum / (n * 2)), phase: el ? el.getAttribute("data-phase") : null, rec: t.run || 0 });
            if (t.audio.length > 3000) t.audio.splice(0, 1000);
          };
        }
        orig.call(this, tap);
      }
    } catch (e) {
      console.warn("audio tap", e);
    }
    return result;
  };
  const startOsc = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...a) {
    t.clicks++;
    t.osc = (t.osc || []).concat([{ at: performance.now(), frequency: this.frequency?.value, activated: navigator.userActivation ? navigator.userActivation.hasBeenActive : true }]);
    return startOsc.apply(this, a);
  };

  const setFreq = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (value, time) {
    for (const o of tracked) {
      if (o.frequency === this && (value === 880 || value === 1174.66 || Math.abs(value - 864) < 0.01 || Math.abs(value - 1174.66 * 432 / 440) < 0.01)) {
        o.__cdClick = true;
        o.__cdFrequency = value;
      }
    }
    return setFreq.call(this, value, time);
  };
  const tracked = new Set();
  const createOsc = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function (...args) {
    const o = createOsc.apply(this, args);
    tracked.add(o);
    return o;
  };
  const previousStart = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    const result = previousStart.apply(this, args);
    if (this.__cdClick) {
      t.osc[t.osc.length - 1].countdownClick = true;
      t.osc[t.osc.length - 1].scheduledFrequency = this.__cdFrequency;
      tracked.delete(this);
    }
    return result;
  };

  // Screenshots only: hold timers while the requested countdown text is captured.
  if (window.name === "") {
    const nativeSet = window.setTimeout.bind(window);
    const nativeClear = window.clearTimeout.bind(window);
    let frozen = false;
    let target = null;
    const held = [];
    window.setTimeout = (fn, delay, ...rest) => {
      if (typeof fn !== "function") return nativeSet(fn, delay, ...rest);
      return nativeSet(() => {
        const run = () => fn(...rest);
        if (frozen) held.push(run);
        else run();
      }, delay);
    };
    window.clearTimeout = nativeClear;
    const mo = new MutationObserver(() => {
      if (!target || frozen) return;
      const el = document.querySelector("[data-testid=song-countdown] [data-countdown-value]");
      if (el && el.textContent.trim() === target) {
        frozen = true;
        for (const a of document.querySelector("[data-testid=song-countdown]").getAnimations({ subtree: true })) a.finish();
      }
    });
    const startMo = () => mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true });
    if (document.documentElement) startMo();
    t.freezeOn = (text) => {
      startMo();
      target = text;
      const el = document.querySelector("[data-testid=song-countdown] [data-countdown-value]");
      if (el && el.textContent.trim() === text) {
        frozen = true;
        for (const a of document.querySelector("[data-testid=song-countdown]").getAnimations({ subtree: true })) a.finish();
      }
    };
    t.release = () => {
      target = null;
      frozen = false;
      for (const run of held.splice(0)) run();
    };
  }

  t.reset = () => {
    t.seq = [];
    t.frames = [];
    t.presses = [];
    t.during = null;
    t.pressDuring = false;
    t.recording = true;
    t.run = (t.run || 0) + 1;
    t.startAt = performance.now();
    prev = null;
  };
}

async function open(lang, vp, reducedMotion = "no-preference") {
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, reducedMotion, serviceWorkers: "block" });
  await ctx.addInitScript(install);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await load(page, lang);
  return { ctx, page, errors };
}
async function load(page, lang) {
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(1000);
  // A reload may restore the previous song after the keyboard appears.
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 3000 }).catch(() => {});
  const picker = page.locator('[data-testid="start-song-picker"]');
  await picker.waitFor({ state: "attached", timeout: 20000 });
  if (await page.locator("[data-testid=hero-hud]").count()) {
    await picker.locator('[data-testid="start-song-picker-close"]').evaluate((el) => el.click());
  } else {
    await picker.getByRole("button", { name: /Échauffements|Warm-?ups?/ }).first().click();
    await page.waitForTimeout(300);
    await picker.locator(".builtin-songs > button").first().click();
  }
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 15000 });
  await page.waitForTimeout(700);
}
const reset = (page) => page.evaluate(() => window.__cd.reset());
async function waitSeq(page, timeout = 7000) {
  await page.waitForFunction(() => {
    const t = window.__cd;
    const go = t.seq.some((s) => s.phase === "go");
    return go && t.clock() > 0.2 || (!t.seq.length && performance.now() - t.startAt > 1300 && t.clock() > 0);
  }, null, { timeout }).catch(() => {});
}
async function start(page) {
  await reset(page);
  await page.locator(PLAY).first().click();
}
async function stop(page) {
  await page.locator("button.t-btn.primary").first().evaluate((el) => {
    const b = el.parentElement.querySelector("button");
    if (b && b !== el && !b.disabled) b.click();
  });
  await page.waitForTimeout(200);
}
const state = (page) => page.evaluate(() => {
  const t = window.__cd;
  return { seq: t.seq, frames: t.frames, during: t.during, presses: t.presses, clock: t.clock(), score: t.score(), audio: t.audio.filter((a) => a.rec === t.run) };
});
async function shot(page, text, name) {
  if (!shots) return;
  await page.evaluate((text) => window.__cd.freezeOn(text), text);
  try {
    const loc = page.locator("[data-testid=song-countdown] [data-countdown-value]").filter({ hasText: new RegExp("^" + text + "$") });
    const ok = await loc.waitFor({ state: "visible", timeout: 10000 }).then(() => true).catch(() => false);
    if (!ok) {
      check("screenshot " + name, false, "countdown text not seen: " + text);
      return;
    }
    await page.screenshot({ path: shots + "/" + name + ".png" });
    const still = await loc.count();
    check("screenshot " + name + " captured " + text, still > 0);
  } finally {
    await page.evaluate(() => window.__cd.release());
  }
}
const texts = (s) => s.seq.map((x) => x.text);
const expected = (lang) => ["3", "2", "1", lang === "fr" ? "Partez !" : "Go!"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function expectStart(page, name, lang, position = 0, timeout = 8000) {
  await page.waitForFunction(() => window.__cd.seq.length > 0, null, { timeout: 2500 }).catch(() => {});
  const seen = await page.evaluate(() => window.__cd.seq.length > 0);
  if (seen) await waitSeq(page, timeout);
  else await page.waitForTimeout(300);
  const s = await state(page);
  const held = s.frames.every((f) => Math.abs(f.clock - position) < 0.15);
  check(name, same(texts(s), expected(lang)) && s.frames.length > 0 && held, { seq: texts(s), clocks: [...new Set(s.frames.map((f) => f.clock.toFixed(2)))].slice(0, 6) });
  return s;
}

try {
  // ── FR, phone: countdown, audio, key presses, replay, sections, modes ──────
  {
    const { ctx, page, errors } = await open("fr", [915, 412]);
    const initial = await page.evaluate(() => ({ activated: navigator.userActivation.hasBeenActive, osc: (window.__cd.osc || []).filter((o) => o.countdownClick) }));
    check("no countdown sound before the first user gesture", initial.osc.length === 0, initial);

    // Reference piano note, played while stopped
    await page.evaluate(() => { window.__cd.run = 1000; window.__cd.press(60); });
    await page.waitForTimeout(1200);
    const notePeak = await page.evaluate(() => Math.max(0, ...window.__cd.audio.filter((a) => a.rec === 1000).map((a) => a.peak)));

    if (shots) await page.evaluate(() => window.__cd.freezeOn("3"));
    await start(page);
    const shotA = shot(page, "3", "fr-3-915x412");
    await shotA;
    await shot(page, "Partez !", "fr-partez-915x412");
    await waitSeq(page);
    let s = await state(page);
    check("FR 915x412: shows 3, 2, 1, Partez !", same(texts(s), expected("fr")), texts(s));
    check("FR 915x412: clock stays at 0 during the countdown", s.frames.length > 0 && s.frames.every((f) => f.clock === 0), [...new Set(s.frames.map((f) => f.clock))].slice(0, 6));
    check("FR 915x412: clock advances after the countdown", s.clock > 0 && (s.seq.length === 0 || s.seq[3]?.at > s.seq[0].at), { clock: s.clock });
    check("FR 915x412: no notes judged during the countdown", s.during !== null && s.frames.every((f) => f.score === 0 && !f.pops), s.during);
    check("normal motion: countdown animates", s.seq.length === 4 && s.seq.some((x) => x.animated.length > 0), s.seq.map((x) => x.animated));
    check("FR 915x412: countdown is big, inside the screen and above the keyboard", s.seq.length === 4 && s.seq.every((x) => x.font >= 48 && x.rect.left >= 0 && x.rect.top >= 0 && x.rect.right <= 915 && x.rect.bottom <= (x.kbTop ?? 412) + 1), s.seq.map((x) => ({ text: x.text, font: x.font, top: Math.round(x.rect.top), bottom: Math.round(x.rect.bottom), kb: Math.round(x.kbTop ?? 0) })));

    await stop(page);
    await page.waitForTimeout(600);

    // Clean audio measurement: no screenshots, no key presses
    await start(page);
    await waitSeq(page);
    s = await state(page);
    const intervals = s.seq.slice(1).map((x, i) => Math.round(x.at - s.seq[i].at));
    check("timing follows 80 BPM (750 ms per beat)", intervals.length === 3 && intervals.every((v) => Math.abs(v - 750) < 180), intervals);
    const frequencies = await page.evaluate(() => (window.__cd.osc || []).filter((o) => o.countdownClick && o.at >= window.__cd.startAt).map((o) => o.scheduledFrequency));
    check("countdown clicks are tuned to A=432", frequencies.length === 4 && frequencies.slice(0, 3).every((f) => Math.abs(f - 864) < 0.1) && Math.abs(frequencies[3] - 1153.3) < 0.1, frequencies.map((f) => Math.round(f * 10) / 10));
    const clickAudio = s.audio.filter((a) => a.phase && a.phase !== "go");
    const clickPeak = Math.max(0, ...clickAudio.map((a) => a.peak));
    const perBeat = ["3", "2", "1"].map((p) => Math.max(0, ...clickAudio.filter((a) => a.phase === p).map((a) => a.peak)));
    const diff = db(clickPeak) - db(notePeak);
    check("countdown click is audible on each beat and about 16–20 dB quieter than a played note", perBeat.every((p) => p > 0.0005) && notePeak > 0 && diff <= -14 && diff >= -24,
      { clickPeakDb: r1(db(clickPeak)), notePeakDb: r1(db(notePeak)), differenceDb: r1(diff), perBeatDb: perBeat.map((p) => r1(db(p))) });
    await stop(page);
    await page.waitForTimeout(600);

    // Presses during the countdown
    await reset(page);
    await page.evaluate(() => { window.__cd.pressDuring = true; });
    await page.locator(PLAY).first().click();
    await page.evaluate(() => {
      const t = window.__cd;
      t.afterHit = null;
      const began = performance.now();
      const frame = () => {
        if (t.clock() > 0 || t.seq.some((x) => x.phase === "go")) {
          t.press(60);
          setTimeout(() => { t.afterHit = t.score(); }, 180);
          return;
        }
        if (performance.now() - began > 8000) return;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await page.waitForFunction(() => window.__cd.afterHit !== null, null, { timeout: 10000 }).catch(() => {});
    s = await state(page);
    check("keys pressed during the countdown score nothing", same(s.presses, ["3", "2"]) && s.during !== null && s.frames.every((f) => f.score === 0 && f.streak === 0 && !f.pops), { presses: s.presses, during: s.during, maxScore: Math.max(0, ...s.frames.map((f) => f.score)), pops: [...new Set(s.frames.map((f) => f.pops).filter(Boolean))] });
    const after = await page.evaluate(() => window.__cd.afterHit);
    check("first note still scores after the countdown", !!after && after.score > 0, after);

    // Jump near the end, then replay from the results
    const bar = await page.locator('[role="slider"]').first().boundingBox();
    await page.mouse.click(bar.x + bar.width * 0.975, bar.y + bar.height / 2);
    const ended = await page.locator("[data-testid=hero-replay]").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
    if (ended) {
      await reset(page);
      await page.locator("[data-testid=hero-replay]").click();
      await expectStart(page, "Rejouer shows the countdown again", "fr");
    } else check("Rejouer shows the countdown again", false, "results did not open");
    await stop(page);

    // Modes
    await page.locator("[data-testid=hero-mode-listen]").click();
    await start(page);
    await page.waitForFunction(() => window.__cd.seq.length > 0, null, { timeout: 2500 }).catch(() => {});
    await waitSeq(page);
    s = await state(page);
    check("Demo mode shows the countdown", same(texts(s), expected("fr")) && s.frames.length > 0 && s.frames.every((f) => f.clock === 0), texts(s));
    await stop(page);
    await page.locator("[data-testid=hero-mode-play]").click();

    for (const hand of ["right", "left"]) {
      await page.locator("[data-testid=practice-hands-" + hand + "]").click();
      await start(page);
      await page.waitForFunction(() => window.__cd.seq.length >= 2, null, { timeout: 2500 }).catch(() => {});
      s = await state(page);
      check("one hand (" + hand + "): countdown holds the clock", s.seq.length >= 2 && s.seq[0].text === "3" && s.frames.length > 0 && s.frames.every((f) => f.clock === 0), texts(s));
      await stop(page);
    }
    await page.locator("[data-testid=practice-hands-both]").click();

    // Speed 100 -> 75 -> 50. 80 BPM at 50% = 1500 ms, capped at 1000 ms.
    await page.locator("[data-testid=practice-speed]").click();
    await page.locator("[data-testid=practice-speed]").click();
    await start(page);
    await page.waitForFunction(() => window.__cd.seq.length >= 2, null, { timeout: 3000 }).catch(() => {});
    s = await state(page);
    check("slow playback caps each beat at 1000 ms", s.seq.length >= 2 && s.seq[0].beatMs === 1000 && Math.abs(s.seq[1].at - s.seq[0].at - 1000) < 200, { beats: s.seq.map((x) => x.beatMs), gap: s.seq[1] ? Math.round(s.seq[1].at - s.seq[0].at) : null });
    // Pause cancels the countdown; resuming counts down again
    await page.locator('button.t-btn.primary[aria-label="Pause"]').first().click();
    await page.waitForTimeout(1200);
    s = await state(page);
    const visible = await page.locator("[data-testid=song-countdown]").count();
    check("pausing during the countdown cancels it", s.seq.length >= 1 && visible === 0 && s.clock === 0, { visible, clock: s.clock, seq: texts(s) });
    await start(page);
    await page.waitForFunction(() => window.__cd.seq.length > 0, null, { timeout: 2000 }).catch(() => {});
    s = await state(page);
    check("resuming a cancelled countdown starts at 3 again", s.seq[0]?.text === "3", texts(s));
    await stop(page);
    await page.locator("[data-testid=practice-speed]").click();

    // Section: choose section 2, play, then seek near its end to force a loop
    await page.locator("[data-testid=section-button]").click();
    const sec = page.locator("[data-testid=section-2]");
    const secStart = Number(await sec.getAttribute("data-start"));
    const secEnd = Number(await sec.getAttribute("data-end"));
    await sec.click();
    await page.waitForTimeout(200);
    await start(page);
    await expectStart(page, "section start shows the countdown and holds the section start", "fr", (secStart / DURATION) * 100);
    await page.locator("[data-testid=song-countdown]").waitFor({ state: "detached", timeout: 3000 }).catch(() => {});
    await reset(page);
    const b2 = await page.locator('[role="slider"]').first().boundingBox();
    await page.mouse.click(b2.x + b2.width * ((secEnd - 0.6) / DURATION), b2.y + b2.height / 2);
    await page.waitForFunction(() => window.__cd.seq.length > 0, null, { timeout: 5000 }).catch(() => {});
    await expectStart(page, "section loop restart shows the countdown again", "fr", (secStart / DURATION) * 100);
    await stop(page);

    // Settings toggle
    await page.getByRole("button", { name: /Ouvrir les réglages|Open settings/ }).first().click();
    const toggle = page.getByRole("switch", { name: /^(Countdown click|Clic du décompte|Son du décompte)$/ });
    const has = await toggle.count();
    check("Settings: countdown click is on by default", has === 1 && (await toggle.getAttribute("aria-checked")) === "true", { has });
    if (has) {
      await toggle.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      if (shots) await page.screenshot({ path: shots + "/fr-settings-toggle-915x412.png" });
      await toggle.click();
      await page.waitForTimeout(700);
    }
    check("FR: 0 console/page errors", errors.length === 0, errors.join(" | "));

    if (has) {
      await load(page, "fr");
      await start(page);
      await page.waitForFunction(() => window.__cd.seq.length > 0, null, { timeout: 12000 }).catch(() => {});
      await waitSeq(page);
      s = await state(page);
      const muted = Math.max(0, ...s.audio.filter((a) => a.phase && a.phase !== "go").map((a) => a.peak));
      await stop(page);
      await page.getByRole("button", { name: /Ouvrir les réglages|Open settings/ }).first().click();
      const checked = await toggle.getAttribute("aria-checked");
      check("Settings: countdown click stays off after reload and the countdown is silent", checked === "false" && same(texts(s), expected("fr")) && muted < 0.0005, { checked, seq: texts(s), peak: muted });
      await toggle.click();
      await page.waitForTimeout(700);
      check("Settings: countdown click can be turned back on", (await toggle.getAttribute("aria-checked")) === "true");
    } else check("Settings: countdown click stays off after reload and the countdown is silent", false, "no toggle");
    await ctx.close();
  }

  // ── EN tablet and small phone with reduced motion ─────────────────────────
  for (const [vp, motion] of [[[1340, 800], "no-preference"], [[851, 393], "reduce"]]) {
    const { ctx, page, errors } = await open("en", vp, motion);
    const tag = "EN " + vp.join("x") + (motion === "reduce" ? " reduced motion" : "");
    if (shots && vp[0] === 1340) await page.evaluate(() => window.__cd.freezeOn("Go!"));
    await start(page);
    if (vp[0] === 1340) await shot(page, "Go!", "en-go-1340x800");
    await waitSeq(page);
    const s = await state(page);
    check(tag + ": shows 3, 2, 1, Go! while the clock stays at 0", same(texts(s), expected("en")) && s.frames.length > 0 && s.frames.every((f) => f.clock === 0), texts(s));
    check(tag + ": countdown is big and inside the play area", s.seq.length === 4 && s.seq.every((x) => x.font >= 48 && x.rect.left >= 0 && x.rect.top >= 0 && x.rect.right <= vp[0] && x.rect.bottom <= (x.kbTop ?? vp[1]) + 1), s.seq.map((x) => ({ text: x.text, font: x.font, top: Math.round(x.rect.top), bottom: Math.round(x.rect.bottom), kb: Math.round(x.kbTop ?? 0) })));
    if (motion === "reduce") check(tag + ": no animation", s.seq.length === 4 && s.seq.every((x) => x.animated.length === 0), s.seq.map((x) => x.animated));
    await stop(page);
    check(tag + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
} catch (e) {
  check("test completed", false, String(e && e.stack ? e.stack : e));
} finally {
  await browser.close();
  clearTimeout(guard);
}
writeSync(1, pass + "/" + (pass + fail) + " PASS\n");
process.exit(fail ? 1 : 0);
