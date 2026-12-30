// Eternia (piano solo): composer and arranger credits on the sheet, readable on desktop and tablet.
// Usage: node tests/verify-sheet-credits.mjs <url> [--shots DIR]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
for (const c of [process.env.PLAYWRIGHT_MODULE, "playwright-core", "/workspace/stage-live/node_modules/playwright-core/index.js"].filter(Boolean)) {
  try { ({ chromium } = require(c)); break; } catch { /* try next */ }
}
const args = process.argv.slice(2);
const si = args.indexOf("--shots");
const shots = si >= 0 ? args[si + 1] : null;
const url = args.find((a) => /^https?:/.test(a));
if (!url || !chromium) { console.log("usage: node tests/verify-sheet-credits.mjs <url> [--shots DIR]"); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
const check = (name, ok, detail = "") => {
  ok ? pass++ : fail++;
  console.log((ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + JSON.stringify(detail) : ""));
};
const guard = setTimeout(() => { console.log("FAIL global timeout"); process.exit(1); }, 175000);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });

async function run(width, height, lang) {
  const tag = width + "x" + height + " " + lang;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("ph37b-pss-recommend", "0"));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  try {
    await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
    const card = page.locator('[data-testid="start-song-picker"] button[data-song-id="eternia-piano-solo"]');
    await card.waitFor({ state: "visible" });
    await card.click();
    await page.locator("[data-testid=hero-hud]").waitFor({ state: "attached" });
    const pss = page.locator("[data-testid=pss-recommend]");
    await pss.waitFor({ state: "visible", timeout: url.includes("piano-hero-37-black") ? 8000 : 300 }).catch(() => {});
    if (await pss.isVisible().catch(() => false)) {
      await page.keyboard.press("Escape");
      await pss.waitFor({ state: "hidden", timeout: 5000 });
    }
    await page.locator("button").filter({ hasText: /^(Partition|Sheet)$/ }).first().click();
    await page.locator(".at-surface svg text").filter({ hasText: "rmxmusicprojects" }).first().waitFor({ state: "attached" });
    await page.waitForTimeout(1200);
    const credits = await page.evaluate(() => {
      const out = [];
      for (const t of document.querySelectorAll(".at-surface svg text")) {
        const text = (t.textContent || "").replace(/\s+/g, " ").trim();
        const isTitle = text === "Eternia (piano solo)";
        if (!isTitle && !/Pemberton|rmxmusicprojects|Music by/.test(text)) continue;
        const cs = getComputedStyle(t);
        const m = t.getScreenCTM();
        const scale = m ? Math.hypot(m.c, m.d) : 1;
        const r = t.getBoundingClientRect();
        out.push({
          text, title: isTitle,
          fontPx: +(parseFloat(cs.fontSize) * scale).toFixed(2),
          x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom),
          visible: r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
        });
      }
      return out;
    });
    const expected = lang === "fr" ? "Arrangement : rmxmusicprojects" : "Arrangement: rmxmusicprojects";
    const composer = credits.find((c) => !c.title && c.text.includes("Daniel Pemberton"));
    const arranger = credits.find((c) => c.text === expected);
    check(tag + ": composer is Daniel Pemberton", !!composer, credits.map((c) => c.text));
    check(tag + ": arranger reads " + expected, !!arranger && !credits.some((c) => /Music by/.test(c.text)), credits.map((c) => c.text));
    check(tag + ": credits are visible and at least 11 px", !!composer && !!arranger && [composer, arranger].every((c) => c.visible && c.fontPx >= 11),
      credits.map(({ text, fontPx, y, bottom, visible }) => ({ text, fontPx, y, bottom, visible })));
    // SVG text boxes include space around the glyphs; ignore 2 px of that padding.
    const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.x, b.x) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 2;
    const collided = credits.some((a, i) => credits.some((b, j) => j > i && overlap(a, b)));
    check(tag + ": title and credits do not overlap", credits.length >= 3 && !collided);
    if (shots) await page.screenshot({ path: shots + "/sheet-credits-" + width + "x" + height + "-" + lang + ".png" });
  } catch (e) {
    check(tag + ": run completed", false, String(e).split("\n")[0]);
    if (shots) await page.screenshot({ path: shots + "/fail-" + width + "x" + height + "-" + lang + ".png" }).catch(() => {});
  }
  check(tag + ": no console errors", errors.length === 0, errors);
  await ctx.close();
}
await run(1340, 800, "fr");
await run(1366, 768, "en");
await browser.close();
clearTimeout(guard);
console.log("RESULT " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
