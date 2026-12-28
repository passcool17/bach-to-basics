#!/usr/bin/env node
// Piano Hero 37 - QA P2 + 2 P3 regression check (Playwright, headless Chrome).
//
//   node tests/verify-qa-p2-p3.mjs [url] [--shots DIR]
//
// Default url: http://127.0.0.1:18817/bach-to-basics/ . Pass the live URL to check production.
// Checks, in French and English, at 915x412 (phone landscape), 960x600 and 1280x800 (tablet):
//   P2  Home: the first row of song cards is fully visible (not clipped by the home scroll
//       area, the keyboard or the viewport) and the home bar stays on one row at 915x412.
//   P3a Settings: every button of every segmented control stays inside its group, its row
//       and the settings drawer (French "Tout" used to stick out ~11 px to the right).
//   P3b Touch targets: Pascal, Camille, Ouvrir (PSS-A50 tester), Réinitialiser les réglages
//       and Fermer (settings close) are at least 44x44 px.
//   Plus: 0 console errors, 0 page errors, 0 HTTP >= 400 responses.
// Exit code 0 = all PASS, 1 = at least one FAIL.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const candidates = [
  process.env.PLAYWRIGHT_MODULE,
  "playwright",
  "/workspace/apps/entite-mallette-v097/node_modules/playwright/index.mjs",
  "/tmp/entite-probe/node_modules/playwright/index.mjs",
].filter(Boolean);
let chromium;
for (const c of candidates) {
  try {
    if (c.startsWith("/") && !existsSync(c)) continue;
    const mod = c.startsWith("/") ? await import(c) : require(c);
    chromium = mod.chromium ?? mod.default?.chromium;
    if (chromium) break;
  } catch {
    /* try next */
  }
}
if (!chromium) {
  console.error("Playwright not found. Set PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs");
  process.exit(2);
}

const args = process.argv.slice(2);
const shotsIdx = args.indexOf("--shots");
const shotsDir = shotsIdx >= 0 ? args[shotsIdx + 1] : null;
const url = args.find((a, i) => !a.startsWith("--") && (shotsIdx < 0 || i !== shotsIdx + 1)) ||
  "http://127.0.0.1:18817/bach-to-basics/";
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const VIEWPORTS = [
  [915, 412],
  [960, 600],
  [1280, 800],
];
const LANGS = ["fr", "en"];
const MIN_TOUCH = 44;
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

for (const [w, h] of VIEWPORTS) {
  for (const lang of LANGS) {
    const tag = w + "x" + h + " " + lang;
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
      locale: "fr-CA",
      serviceWorkers: "block",
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200));
    });
    page.on("pageerror", (e) => errors.push("pageerror: " + String(e).slice(0, 200)));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    page.on("requestfailed", (r) => {
      const t = r.failure()?.errorText || "";
      if (!/ERR_ABORTED/.test(t)) errors.push("failed " + r.url() + " " + t);
    });
    await page.goto(url + (lang === "en" ? "?lang=en" : ""), { waitUntil: "load" });
    await page.waitForSelector(".builtin-songs > button", { timeout: 20000 });
    await page.waitForTimeout(2500);

    // ── P2: home first row of cards ──
    const home = await page.evaluate(() => {
      const r1 = (n) => Math.round(n * 10) / 10;
      const cards = [...document.querySelectorAll(".builtin-songs > button")];
      const first = cards[0];
      const top0 = first.getBoundingClientRect().top;
      const row = cards.filter((c) => Math.abs(c.getBoundingClientRect().top - top0) < 2);
      const sc = document.querySelector("[data-home-scroll]");
      const scR = sc.getBoundingClientRect();
      // Keyboard top = bottom of the practice area that holds the home overlay.
      const area = sc.parentElement.parentElement.getBoundingClientRect();
      const clipBottom = Math.min(scR.bottom, area.bottom, innerHeight);
      const worst = Math.max(...row.map((c) => c.getBoundingClientRect().bottom - clipBottom));
      const bar = document.querySelector('[data-testid="home-bar"]');
      const kids = [...bar.children].filter((k) => k.getBoundingClientRect().height > 0);
      const tops = kids.map((k) => k.getBoundingClientRect().top + k.getBoundingClientRect().height / 2);
      const barRows = Math.max(...tops) - Math.min(...tops) > 12 ? 2 : 1;
      const filters = [...document.querySelectorAll("[data-level-filter]")];
      const fTops = new Set(filters.map((f) => Math.round(f.getBoundingClientRect().top)));
      const barOver = bar.scrollWidth - bar.clientWidth;
      const profs = [...document.querySelectorAll("[data-profile]")].map((b) => {
        const r = b.getBoundingClientRect();
        return { t: b.innerText.trim(), w: r1(r.width), h: r1(r.height) };
      });
      return {
        rowCards: row.length,
        clipPx: r1(Math.max(0, worst)),
        clipBottom: r1(clipBottom),
        cardBottom: r1(Math.max(...row.map((c) => c.getBoundingClientRect().bottom))),
        barRows,
        filterRows: fTops.size,
        barOver,
        barH: r1(bar.getBoundingClientRect().height),
        profs,
        hOverflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      "P2 " + tag + " first row of song cards fully visible",
      home.clipPx <= 0.5,
      "clipped " + home.clipPx + " px (card bottom " + home.cardBottom + ", visible area bottom " + home.clipBottom + ", " + home.rowCards + " cards)"
    );
    if (w === 915) {
      check(
        "P2 " + tag + " home bar on one row",
        home.barRows === 1 && home.filterRows === 1 && home.barOver <= 1,
        "bar rows " + home.barRows + ", filter rows " + home.filterRows + ", bar height " + home.barH + ", bar overflow-x " + home.barOver
      );
    }
    check("P2 " + tag + " no horizontal page overflow", home.hOverflow <= 0, "overflow " + home.hOverflow + " px");
    for (const p of home.profs) {
      check(
        "P3b " + tag + " profile " + p.t + " >= 44x44",
        p.w >= MIN_TOUCH - 0.5 && p.h >= MIN_TOUCH - 0.5,
        p.w + "x" + p.h
      );
    }
    if (shotsDir && w === 915) await page.screenshot({ path: shotsDir + "/home-" + w + "x" + h + "-" + lang + ".png" });

    // ── Settings ──
    await page.getByRole("button", { name: /^(Ouvrir les réglages|Open settings)$/ }).click();
    await page.waitForTimeout(900);
    const st = await page.evaluate(() => {
      const r1 = (n) => Math.round(n * 10) / 10;
      const groups = [...document.querySelectorAll('.settings-row [role="radiogroup"]')].filter(
        (g) => g.getBoundingClientRect().width > 0
      );
      const bad = [];
      let keyNames = null;
      for (const g of groups) {
        const row = g.closest(".settings-row");
        const rowR = row.getBoundingClientRect();
        let drawer = g.parentElement;
        while (drawer && !/auto|scroll|hidden|clip/.test(getComputedStyle(drawer).overflowY)) drawer = drawer.parentElement;
        const dR = drawer ? drawer.getBoundingClientRect() : { left: 0, right: innerWidth };
        const gR = g.getBoundingClientRect();
        const limit = Math.min(rowR.right, dR.right, innerWidth);
        const limitL = Math.max(rowR.left, dR.left, 0);
        let over = 0;
        for (const b of g.querySelectorAll("button")) {
          const bR = b.getBoundingClientRect();
          over = Math.max(over, bR.right - limit, limitL - bR.left, bR.right - gR.right);
        }
        over = Math.max(over, g.scrollWidth - g.clientWidth);
        const label = g.getAttribute("aria-label") || "";
        if (/touches|keyboard label/i.test(label)) {
          const tout = [...g.querySelectorAll("button")].pop();
          keyNames = { label, over: r1(Math.max(0, over)), toutRight: r1(tout.getBoundingClientRect().right), limit: r1(limit) };
        }
        if (over > 0.5) bad.push(label + " +" + r1(over) + " px");
      }
      const size = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { w: r1(r.width), h: r1(r.height) };
      };
      const open = [...document.querySelectorAll("button")].find(
        (b) => b.dataset.testid === "pss-tester-open" || /^(Ouvrir|Open)$/.test(b.innerText.trim())
      );
      const reset = document.querySelector('[data-testid="reset-settings"]');
      const close = document.querySelector('button[aria-label="Close settings"], button[aria-label="Fermer les réglages"]');
      return { groups: groups.length, bad, keyNames, open: size(open), reset: size(reset), close: size(close) };
    });
    check(
      "P3a " + tag + " settings segmented controls inside their row",
      st.groups > 0 && st.bad.length === 0,
      st.groups + " groups; " + (st.bad.length ? st.bad.join(", ") : "0 overflow") +
        (st.keyNames ? "; keyboard names « Tout/All » right " + st.keyNames.toutRight + " vs limit " + st.keyNames.limit : "")
    );
    for (const [name, s] of [["Ouvrir", st.open], ["Réinitialiser", st.reset], ["Fermer", st.close]]) {
      check(
        "P3b " + tag + " " + name + " >= 44x44",
        !!s && s.w >= MIN_TOUCH - 0.5 && s.h >= MIN_TOUCH - 0.5,
        s ? s.w + "x" + s.h : "not found"
      );
    }
    if (shotsDir && w === 915 && lang === "fr") {
      const row = page.locator(".settings-row").filter({ hasText: "sur le clavier" }).first();
      await row.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await page.screenshot({ path: shotsDir + "/settings-" + w + "x" + h + "-fr.png" });
    }
    await page.waitForTimeout(300);
    check("ERR " + tag + " 0 console/page/404 errors", errors.length === 0, errors.length ? errors.slice(0, 5).join(" | ") : "none");
    await ctx.close();
  }
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log("\nRESULT " + (failed.length ? "FAIL" : "PASS") + ": " + (results.length - failed.length) + "/" + results.length + " checks passed, " + failed.length + " failed (" + url + ")");
process.exit(failed.length ? 1 : 0);
