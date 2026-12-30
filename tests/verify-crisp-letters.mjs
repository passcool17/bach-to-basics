// Sharp falling-note letters on a Galaxy S20 FE (DPR 2.625).
// Usage: node tests/verify-crisp-letters.mjs [url] --prefix before|after [--shots DIR] [--perf]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const url = args.find((a) => /^https?:/.test(a)) || "http://127.0.0.1:18872/bach-to-basics/";
const prefix = opt("--prefix", "after");
const shots = opt("--shots", null);
if (shots) mkdirSync(shots, { recursive: true });
const DPR = 2.625;
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + JSON.stringify(detail) : ""));
}
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });

async function open() {
  const ctx = await browser.newContext({
    viewport: { width: 915, height: 412 }, deviceScaleFactor: DPR,
    hasTouch: true, isMobile: true, serviceWorkers: "block",
  });
  await ctx.route("**/assets/index-*.js", async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    const re = /async init\(([\w$]+)\)\{await this\.app\.init\(\{canvas:\1,width:this\.opts\.width,height:this\.opts\.height,backgroundColor:/;
    if (!re.test(body)) throw new Error("Renderer instrumentation marker missing");
    body = body.replace(re, (m) => "async init(" + m.match(re)[1] + "){window.__notes=this;await " + m.slice(m.indexOf("await ") + 6));
    const headers = { ...res.headers() };
    delete headers["content-encoding"];
    delete headers["content-length"];
    await route.fulfill({ status: res.status(), headers, body });
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=fr");
  await page.locator("[data-piano-keyboard] canvas").waitFor({ state: "attached", timeout: 30000 });
  await page.locator('.builtin-songs > button[data-song-id="carol-of-the-bells"]').click({ timeout: 20000 });
  await page.locator("[data-testid=hero-hud]").waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
  return { ctx, page };
}

try {
  if (!args.includes("--perf-only")) {
  const { ctx, page } = await open();
  for (const [w, h] of [[412, 915], [915, 412]]) {
    await page.setViewportSize({ width: w, height: h });
    // The game asks to turn the phone to landscape; hide that prompt only to measure portrait rendering.
    await page.waitForTimeout(800);
    await page.addStyleTag({ content: '[data-testid="portrait-guard"]{display:none!important}' });
    const info = await page.evaluate(({ w, h }) => {
      const n = window.__notes;
      const c = n.app.canvas, r = c.getBoundingClientRect();
      const labels = [...n.active.values()].filter((b) => b.label.visible && b.label.text);
      let best = null;
      for (const b of labels) {
        const q = b.label.getBounds();
        const cy = q.y + q.height / 2, cx = q.x + q.width / 2;
        if (b.label.text !== "G" || cy < 90 || cy > r.height - 25) continue;
        if (w > h && cx > 450) continue;
        if (!best || cy > best.y - r.y) best = { x: r.x + cx, y: r.y + cy, text: b.label.text };
      }
      const fractional = labels.filter((b) => {
        const l = b.label;
        const dx = (b.container.x + l.x) * devicePixelRatio;
        const dy = (b.container.y + l.y) * devicePixelRatio;
        return Math.abs(dx - Math.round(dx)) > 0.02 || Math.abs(dy - Math.round(dy)) > 0.02;
      }).length;
      return {
        dpr: devicePixelRatio, css: [r.width, r.height], backing: [c.width, c.height],
        resolution: n.app.renderer.resolution, quality: n.noteQuality,
        labels: labels.length, fractional,
        fonts: [...new Set(labels.map((b) => b.label.style.fontSize))],
        textResolution: [...new Set(labels.map((b) => b.label._resolution))],
        best,
      };
    }, { w, h });
    const tag = w + "x" + h;
    check(tag + ": canvas uses at least CSS size × min(DPR, 2)",
      info.backing[0] >= Math.floor(info.css[0] * Math.min(DPR, 2)) - 1 &&
      info.backing[1] >= Math.floor(info.css[1] * Math.min(DPR, 2)) - 1,
      { dpr: info.dpr, css: info.css, backing: info.backing, resolution: info.resolution, quality: info.quality, textResolution: info.textResolution, fonts: info.fonts });
    if (!info.best) { check(tag + ": letter found", false, info); continue; }
    const png = await page.screenshot({ scale: "device" });
    const m = await page.evaluate(async ({ data, best, dpr }) => {
      const blob = new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: "image/png" });
      const bmp = await createImageBitmap(blob);
      const size = 60;
      const c = document.createElement("canvas");
      c.width = size; c.height = size;
      const g = c.getContext("2d");
      g.drawImage(bmp, Math.round(best.x * dpr) - size / 2, Math.round(best.y * dpr) - size / 2, size, size, 0, 0, size, size);
      const d = g.getImageData(0, 0, size, size).data;
      const lum = new Float64Array(size * size);
      for (let i = 0; i < lum.length; i++) lum[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
      let sum = 0, sq = 0, count = 0, maxEdge = 0;
      for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        const l = 4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - size] - lum[i + size];
        sum += l; sq += l * l; count++;
        maxEdge = Math.max(maxEdge, Math.abs(lum[i + 1] - lum[i]), Math.abs(lum[i + size] - lum[i]));
      }
      const z = document.createElement("canvas");
      z.width = size * 4; z.height = size * 4;
      const zg = z.getContext("2d");
      zg.imageSmoothingEnabled = false;
      zg.drawImage(c, 0, 0, z.width, z.height);
      return {
        laplacian: +(sq / count - (sum / count) ** 2).toFixed(1),
        maxEdge: +maxEdge.toFixed(1),
        zoom: z.toDataURL("image/png").split(",")[1],
      };
    }, { data: png.toString("base64"), best: info.best, dpr: DPR });
    if (shots) writeFileSync(shots + "/" + prefix + "-letter-" + tag + ".png", Buffer.from(m.zoom, "base64"));
    // Old 12 px letters measured about 2700 (portrait) and 1440 (landscape).
    check(tag + ": falling letter is sharp", m.laplacian >= (w < h ? 3500 : 2200),
      { letter: info.best.text, laplacian: m.laplacian, maxEdge: m.maxEdge });
    check(tag + ": letters are aligned to device pixels", info.labels > 0 && info.fractional === 0,
      { labels: info.labels, fractional: info.fractional });
  }
  check("no console errors", page.errors.length === 0, page.errors);
  await ctx.close();
  }

  if (args.includes("--perf") || args.includes("--perf-only")) {
    for (const throttle of [1, 4]) {
      const { ctx, page } = await open();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Performance.enable");
      if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
      await page.locator("button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play]").first().click();
      await page.waitForFunction(() => {
        const s = document.querySelector('[role="slider"]');
        const f = s && [...s.querySelectorAll("div")].find((d) => /%$/.test(d.style.width) && d.className.includes("absolute"));
        return f && parseFloat(f.style.width) > 0 && document.querySelector("[data-testid=song-countdown]")?.getAttribute("data-phase") !== "3";
      }, null, { timeout: 20000, polling: 100 });
      await page.waitForTimeout(800);
      const get = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
      const m0 = await get();
      const result = await page.evaluate(() => new Promise((resolve) => {
        const frames = [];
        let start = 0, last = 0;
        const f = (t) => {
          if (!start) { start = last = t; requestAnimationFrame(f); return; }
          frames.push(t - last); last = t;
          if (t - start < 7000) requestAnimationFrame(f);
          else {
            const s = [...frames].sort((a, b) => a - b);
            resolve({
              fps: +(frames.length * 1000 / (t - start)).toFixed(1),
              median: +s[Math.floor(s.length / 2)].toFixed(1),
              p90: +s[Math.floor(s.length * 0.9)].toFixed(1),
              resolution: window.__notes.app.renderer.resolution,
            });
          }
        };
        requestAnimationFrame(f);
      }));
      const m1 = await get();
      console.log("PERF " + JSON.stringify({
        prefix, viewport: "915x412", dpr: DPR, throttle, ...result,
        taskMsPerSec: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000 / 7),
        load: +os.loadavg()[0].toFixed(1), errors: page.errors,
      }));
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      await ctx.close();
    }
  }
} catch (e) {
  check("test completed", false, String(e.stack || e));
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
