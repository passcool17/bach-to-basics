// No "More songs" hint; big hand choice before a song and while paused, saved per profile.
// Usage: node tests/verify-hands-hint.mjs <url> [--shots DIR] [--prefix NAME]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const option = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const input = args.find((a) => a.startsWith("http"));
if (!input) {
  console.log("usage: node tests/verify-hands-hint.mjs <url> [--shots DIR] [--prefix NAME]");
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

async function run(width, height) {
  const tag = width + "x" + height;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: "block" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const picker = page.locator('[data-testid="start-song-picker"]');
  const toggle = (place) => page.locator('[data-testid="hand-toggle-' + place + '"]');
  const choice = (place, h) => toggle(place).locator('[data-hand="' + h + '"]');
  const selected = async (loc) => {
    if (!(await loc.count()) || !(await loc.first().isVisible())) return "missing";
    const attr = loc === page.locator('[data-testid=practice-hands]') ? "data-testid" : "data-hand";
    return (await loc.locator('[aria-pressed="true"]').evaluateAll((els, a) => els.map((e) => e.getAttribute(a)), attr)).join(",");
  };
  const old = page.locator('[data-testid="practice-hands"]');
  const oldSelected = async () => (await old.locator("[aria-pressed=true]").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")))).join(",").replace("practice-hands-", "");
  const expectHand = async (name, place, h) => {
    await page.waitForTimeout(150);
    const got = await selected(toggle(place));
    check(tag + " " + name, got === h, place + ": " + got + ", expected " + h);
  };
  const visibleToggle = async (place, labels) => {
    const t = toggle(place);
    const visible = (await t.count()) > 0 && (await t.isVisible());
    if (!visible) {
      check(tag + " " + place + " hand toggle visible", false);
      return false;
    }
    const info = await t.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
        buttons: [...el.querySelectorAll("button")].map((b) => {
          const q = b.getBoundingClientRect();
          return { text: b.textContent.trim(), w: Math.round(q.width), h: Math.round(q.height) };
        }),
      };
    });
    check(tag + " " + place + " hand toggle visible, ≥44 px targets",
      info.inside && JSON.stringify(info.buttons.map((b) => b.text)) === JSON.stringify(labels) &&
      info.buttons.every((b) => b.w >= 44 && b.h >= 44), JSON.stringify(info));
    return true;
  };
  const hintAbsent = async (name) => {
    const info = await picker.evaluate((el) => {
      const bar = el.querySelector('[data-testid="home-bar"]');
      const r = bar?.getBoundingClientRect();
      return {
        hints: document.querySelectorAll('.home-more-fade, .home-more-pill, [data-testid="home-more"]').length,
        text: /Plus de chansons|More songs/.test(el.innerText),
        overflow: el.scrollWidth > el.clientWidth + 1 || (bar ? bar.scrollWidth > bar.clientWidth + 1 : false) ||
          document.documentElement.scrollWidth > innerWidth + 1,
        barInside: !!r && r.left >= 0 && r.right <= innerWidth + 1,
      };
    });
    check(tag + " " + name + ": More songs hint absent, no overflow",
      info.hints === 0 && !info.text && !info.overflow && info.barInside, JSON.stringify(info));
  };
  const shot = async (name) => {
    if (!shots) return;
    await page.waitForTimeout(400);
    await page.screenshot({ path: shots + "/" + prefix + "-" + name + "-" + tag + ".png" });
  };
  const openSong = async () => {
    await picker.locator('[data-song-id="eternia"]').click();
    const ok = page.locator("[data-testid=pss-recommend-ok]");
    if (black) {
      await ok.waitFor({ state: "visible", timeout: 5000 }).catch(() => undefined);
      if (await ok.count()) {
        await visibleToggle("recommend", ["Main gauche", "Deux mains", "Main droite"]);
        await expectHand("recommended settings show the same hands", "recommend", "left");
        await ok.click();
      }
    }
    await page.waitForTimeout(800);
    const pause = page.locator('button.t-btn.primary[aria-label="Pause"]');
    if (await pause.count()) await pause.first().click();
    await page.waitForTimeout(200);
  };
  const FR = ["Main gauche", "Deux mains", "Main droite"];
  try {
    await page.goto(base + "?lang=fr", { waitUntil: "load" });
    await picker.waitFor({ state: "visible" });
    await page.waitForTimeout(500);
    await hintAbsent("song list");
    await picker.locator("[data-home-scroll]").evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(200);
    await hintAbsent("bottom of song list");
    await picker.locator("[data-home-scroll]").evaluate((el) => { el.scrollTop = 0; });

    const hasStart = await visibleToggle("start", FR);
    await shot("hands-start");
    if (hasStart) {
      await expectHand("both hands by default", "start", "both");
      await choice("start", "left").tap();
      await expectHand("one tap chooses left hand", "start", "left");
      await picker.locator('[data-profile="camille"]').tap();
      await expectHand("Camille starts with both hands", "start", "both");
      await choice("start", "right").tap();
      await expectHand("Camille chooses right hand", "start", "right");
      await picker.locator('[data-profile="pascal"]').tap();
      await expectHand("Pascal keeps left hand", "start", "left");
    }
    await page.reload({ waitUntil: "load" });
    await picker.waitFor({ state: "visible" });
    await expectHand("Pascal persists after reload", "start", "left");
    await picker.locator('[data-profile="camille"]').tap();
    await expectHand("Camille persists after reload", "start", "right");
    await picker.locator('[data-profile="pascal"]').tap();

    await openSong();
    check(tag + " old control follows the start choice", (await oldSelected()) === "left", await oldSelected());

    const play = page.locator('button.t-btn.primary[aria-label=Lecture], button.t-btn.primary[aria-label=Play], button.t-btn.primary[aria-label="Resume playback"], button.t-btn.primary[aria-label^="Reprendre"]').first();
    await play.click();
    await page.waitForTimeout(800);
    check(tag + " pause panel hidden during countdown/play", !(await toggle("pause").count()));
    await page.locator('button.t-btn.primary[aria-label="Pause"]').first().click();
    await page.waitForTimeout(300);
    const hasPause = await visibleToggle("pause", FR);
    await shot("hands-pause");
    if (hasPause) {
      await expectHand("pause shows current hands", "pause", "left");
      await choice("pause", "right").tap();
      await page.waitForTimeout(150);
      check(tag + " pause choice changes old control", (await oldSelected()) === "right", await oldSelected());
      await play.click();
      // Wait until notes are falling, then check which hands are drawn as active.
      await page.waitForFunction(() => document.querySelector('[data-testid="song-countdown"]')?.getAttribute("data-phase") === "1", null, { timeout: 12000 }).catch(() => undefined);
      await page.waitForTimeout(500);
      const hands = await page.evaluate(() => {
        for (const c of document.querySelectorAll("canvas")) {
          for (const k of Object.keys(c)) {
            if (!k.startsWith("__reactFiber")) continue;
            for (let f = c[k], i = 0; f && i < 15; i++, f = f.return) {
              for (let h = f.memoizedState, j = 0; h && j < 80; j++, h = h.next) {
                const v = h.memoizedState;
                for (const x of [v, v && v.current]) {
                  if (x && typeof x === "object" && x.app && x.active instanceof Map) {
                    const out = {};
                    for (const b of x.active.values()) {
                      if (!b.note) continue;
                      const hand = b.note.hand;
                      out[hand] ??= [];
                      const a = Math.round(b.container.alpha * 100) / 100;
                      if (!out[hand].includes(a)) out[hand].push(a);
                    }
                    return out;
                  }
                }
              }
            }
          }
        }
        return null;
      });
      check(tag + " right hand is the active hand on the highway",
        !!hands && JSON.stringify(hands.right) === "[1]" && JSON.stringify(hands.left) === "[0.28]", JSON.stringify(hands));
      await page.locator('button.t-btn.primary[aria-label="Pause"]').first().click();
      await page.waitForTimeout(300);
      await page.locator('[data-testid="practice-hands-both"]').tap();
      await expectHand("old control updates pause toggle", "pause", "both");
      await choice("pause", "right").tap();
      await page.reload({ waitUntil: "load" });
      await picker.waitFor({ state: "visible" });
      await expectHand("pause choice persists for Pascal", "start", "right");
      await picker.locator('[data-profile="camille"]').tap();
      await expectHand("Camille unchanged", "start", "right");
      await choice("start", "left").tap();
      await picker.locator('[data-profile="pascal"]').tap();
      await expectHand("profiles remain independent", "start", "right");
    }
    await page.goto(base + "?lang=en", { waitUntil: "load" });
    await picker.waitFor({ state: "visible" });
    await visibleToggle("start", ["Left hand", "Both hands", "Right hand"]);
    check(tag + " 0 console errors", errors.length === 0, errors.join(" | "));
  } catch (e) {
    check(tag, false, String(e).split("\n")[0]);
  } finally {
    await ctx.close();
  }
}

try {
  for (const [w, h] of [[1340, 800], [1920, 1080]]) await run(w, h);
} finally {
  clearTimeout(guard);
  await browser.close();
}
console.log(failed ? "RESULT FAIL " + failed : "RESULT PASS");
process.exit(failed ? 1 : 0);
