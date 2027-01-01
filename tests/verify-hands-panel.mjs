// The ready/pause hand panel must not cover the note highway.
// Usage: node tests/verify-hands-panel.mjs <url> [--shots DIR] [--prefix NAME]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const option = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const input = args.find((a) => a.startsWith("http"));
if (!input) {
  console.log("usage: node tests/verify-hands-panel.mjs <url> [--shots DIR] [--prefix NAME]");
  process.exit(2);
}
const base = input.endsWith("/") ? input : input + "/";
const black = base.includes("piano-hero-37-black");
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

async function inspect(page) {
  return page.evaluate(() => {
    const box = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    const area = (a, b) =>
      Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
      Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const p = document.querySelector('[data-testid="hand-panel"]');
    let renderer = null, canvas = null;
    for (const c of document.querySelectorAll("canvas")) {
      for (const k of Object.keys(c)) {
        if (!k.startsWith("__reactFiber")) continue;
        for (let f = c[k], i = 0; f && i < 15 && !renderer; i++, f = f.return) {
          for (let h = f.memoizedState, j = 0; h && j < 80 && !renderer; j++, h = h.next) {
            const v = h.memoizedState;
            for (const x of [v, v && v.current]) {
              if (x && typeof x === "object" && x.app && x.active instanceof Map) {
                renderer = x; canvas = c; break;
              }
            }
          }
        }
      }
      if (renderer) break;
    }
    if (!p || !canvas) return { missing: true, panel: !!p, canvas: !!canvas };
    const pr = box(p.getBoundingClientRect());
    const hr = box(canvas.getBoundingClientRect());
    const notes = [];
    for (const b of renderer.active.values()) {
      if (!b.note || !b.container.visible) continue;
      const top = hr.top + b.container.y;
      const bottom = top + b.barHeight;
      if (bottom >= hr.bottom - 120 && top < hr.bottom)
        notes.push({ hand: b.note.hand, bottom: Math.round(bottom) });
    }
    const buttons = [...p.querySelectorAll("button")].map((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        text: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height),
        hit: hit === b || b.contains(hit),
      };
    });
    const row = document.querySelector(".transport-row");
    const overlaps = row ? [...row.querySelectorAll("button")].filter((b) => {
      if (p.contains(b)) return false;
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && area(pr, box(r)) > 1;
    }).map((b) => b.getAttribute("aria-label") || b.textContent.trim()) : [];
    const round = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)]));
    const rowRect = row?.getBoundingClientRect();
    return {
      overlap: Math.round(area(pr, hr)),
      panel: round(pr), highway: round(hr), bottomNotes: notes.length, buttons, overlaps,
      inside: pr.left >= 0 && pr.top >= 0 && pr.right <= innerWidth + 1 && pr.bottom <= innerHeight + 1,
      rowOverflow: row ? row.scrollWidth > row.clientWidth + 1 : false,
      inRow: !!p.closest(".transport-row"),
      rowClips: !!p.closest(".transport-row") && (pr.top < rowRect.top - 1 || pr.bottom > rowRect.bottom + 1),
    };
  });
}

try {
  for (const [width, height] of [[1340, 800], [1920, 1080]]) {
    const tag = width + "x" + height;
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: "block" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    const verify = async (phase) => {
      await page.waitForTimeout(300);
      let s = await inspect(page);
      for (let i = 0; i < 20 && !s.missing && s.bottomNotes === 0; i++) {
        await page.waitForTimeout(250);
        s = await inspect(page);
      }
      if (s.missing) { check(tag + " " + phase + " panel and highway present", false, JSON.stringify(s)); return; }
      check(tag + " " + phase + ": notes visible at the bottom", s.bottomNotes > 0, String(s.bottomNotes));
      check(tag + " " + phase + ": panel does not cover the highway", s.overlap === 0,
        "overlap " + s.overlap + " px², panel " + JSON.stringify(s.panel) + ", highway " + JSON.stringify(s.highway));
      check(tag + " " + phase + ": compact, labeled, one-tap targets",
        s.inside && !s.rowOverflow && !s.rowClips && s.overlaps.length === 0 && s.panel.bottom - s.panel.top <= 56 &&
        JSON.stringify(s.buttons.map((b) => b.text)) === JSON.stringify(["Main gauche", "Deux mains", "Main droite"]) &&
        s.buttons.every((b) => b.w >= 44 && b.h >= 44 && b.hit),
        JSON.stringify({ buttons: s.buttons, overlaps: s.overlaps, rowOverflow: s.rowOverflow, rowClips: s.rowClips }));
      if (shots) await page.screenshot({ path: shots + "/" + prefix + "-hands-" + phase + "-" + tag + ".png" });
      const place = phase === "ready" ? "ready" : "pause";
      const next = phase === "ready" ? "left" : "right";
      await page.locator('[data-testid="hand-toggle-' + place + '"] [data-hand="' + next + '"]').tap();
      await page.waitForTimeout(150);
      const pressed = await page.locator('[data-testid="practice-hands-' + next + '"]').getAttribute("aria-pressed");
      check(tag + " " + phase + ": one tap changes hands", pressed === "true");
    };
    try {
      await page.goto(base + "?lang=fr", { waitUntil: "load" });
      const picker = page.locator('[data-testid="start-song-picker"]');
      await picker.locator('[data-song-id="eternia"]').click();
      if (black) {
        const ok = page.locator("[data-testid=pss-recommend-ok]");
        await ok.waitFor({ state: "visible", timeout: 5000 }).catch(() => undefined);
        // Dismiss the recommended settings without starting: stop is not needed if Escape starts it.
        if (await ok.count()) await ok.click();
      }
      await page.waitForTimeout(1000);
      const pause = page.locator('button.t-btn.primary[aria-label="Pause"]');
      if (await pause.count()) {
        await pause.first().click();
        await page.locator('button[aria-label="Restart"], button[aria-label="Redémarrer"], button[aria-label="Recommencer"]').first().click();
        await page.waitForTimeout(500);
      }
      await verify("ready");

      const play = page.locator('button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play], button.t-btn.primary[aria-label="Resume playback"], button.t-btn.primary[aria-label^="Reprendre"]').first();
      await play.click();
      await page.waitForFunction(() => !document.querySelector('[data-testid="song-countdown"]'), null, { timeout: 15000 });
      await page.waitForTimeout(500);
      check(tag + " hidden during play", !(await page.locator('[data-testid="hand-panel"]').count()));
      await pause.first().click();
      await verify("pause");
      check(tag + " 0 console errors", errors.length === 0, errors.join(" | "));
    } catch (e) {
      check(tag, false, String(e).split("\n")[0]);
      if (shots) await page.screenshot({ path: shots + "/" + prefix + "-error-" + tag + ".png" }).catch(() => undefined);
      console.log(await page.locator(".transport-row button").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") || "") + " / " + (e.getAttribute("title") || ""))).catch(() => []));
    } finally {
      await ctx.close();
    }
  }
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(failed ? "RESULT FAIL " + failed : "RESULT PASS");
process.exit(failed ? 1 : 0);
