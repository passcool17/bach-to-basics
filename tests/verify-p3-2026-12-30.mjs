// P3 checks (Dec 30, 2026): translated level suffixes, full selector titles,
// composer line below the sticky filter bar, French MIDI texts.
// Usage: node tests/verify-p3-2026-12-30.mjs [url] [--shots DIR]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync, writeSync } from "node:fs";

const args = process.argv.slice(2);
const si = args.indexOf("--shots");
const shots = si >= 0 ? args[si + 1] : null;
const url = args.find((a, i) => !a.startsWith("--") && (si < 0 || i !== si + 1)) || "http://localhost:18863/bach-to-basics/";
if (shots) mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  ok ? pass++ : fail++;
  writeSync(1, (ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "") + "\n");
}
const guard = setTimeout(() => { writeSync(1, "FAIL global timeout\n"); process.exit(1); }, 170000);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const shot = async (page, name) => { if (shots) await page.screenshot({ path: shots + "/" + name + ".png" }); };

async function open(lang, vp, midi = "none") {
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, serviceWorkers: "block" });
  await ctx.addInitScript((midi) => {
    if (midi === "unsupported") {
      try { delete Navigator.prototype.requestMIDIAccess; } catch {}
      try { Object.defineProperty(navigator, "requestMIDIAccess", { value: undefined, configurable: true }); } catch {}
    } else {
      const port = { id: "t0", name: "Midi Through Port-0", type: "input", state: "connected", connection: "open", manufacturer: "", onmidimessage: null,
        addEventListener() {}, removeEventListener() {}, open() { return Promise.resolve(this); }, close() { return Promise.resolve(this); } };
      const access = { inputs: new Map([["t0", port]]), outputs: new Map(), sysexEnabled: false, onstatechange: null, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(navigator, "requestMIDIAccess", { value: () => Promise.resolve(access), configurable: true });
    }
  }, midi);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
  await page.locator(".builtin-songs > button").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  return { ctx, page, errors };
}

const SONGS = [
  { id: "hes-a-pirate-facile", order: 16, base: "He's a Pirate", level: "easy" },
  { id: "neverending-story-facile", order: 17, base: "The NeverEnding Story", level: "easy" },
  { id: "hes-a-pirate-intermediaire", order: 31, base: "He's a Pirate", level: "intermediate" },
  { id: "neverending-story-intermediaire", order: 32, base: "The NeverEnding Story", level: "intermediate" },
];
const LEVEL = { en: { easy: "Easy", intermediate: "Intermediate" }, fr: { easy: "Facile", intermediate: "Intermédiaire" } };

try {
  for (const vp of [[851, 393], [915, 412], [1340, 800]]) {
    for (const lang of ["en", "fr"]) {
      const tag = vp.join("x") + "-" + lang;
      const { ctx, page, errors } = await open(lang, vp);
      const gridText = await page.locator(".builtin-songs").innerText();
      const missing = SONGS.filter((s) => !gridText.includes(s.base + " (" + LEVEL[lang][s.level] + ")"));
      if (lang === "en") check(tag + ": titles EN list has no French level suffix", missing.length === 0 && !/\((Facile|Intermédiaire)\)/.test(gridText), missing.map((s) => s.id).join(", "));
      else check(tag + ": titles FR list keeps French level suffix", missing.length === 0, missing.map((s) => s.id).join(", "));

      const card = page.locator('.builtin-songs > button[data-song-id="neverending-story-facile"]');
      await card.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.waitForTimeout(150);
      const credit = await card.evaluate((el) => {
        const c = el.firstElementChild;
        const r = c.getBoundingClientRect();
        const bar = document.querySelector("[data-testid=home-bar]").getBoundingClientRect();
        return { text: c.textContent, top: r.top, barBottom: bar.bottom, cut: c.scrollWidth > c.clientWidth + 1 };
      });
      check(tag + ": titles composer line is below the sticky filter bar", credit.top >= credit.barBottom - 1 && !credit.cut, credit.text + " top " + credit.top.toFixed(1) + ", bar bottom " + credit.barBottom.toFixed(1));
      if (vp[0] === 915 && lang === "en") await shot(page, "en-song-list-915x412");

      for (const s of SONGS) {
        const b = page.locator('.builtin-songs > button[data-song-id="' + s.id + '"]');
        await b.click();
        const sel = page.locator("[data-testid=song-menu-button]");
        await sel.waitFor({ timeout: 15000 });
        await page.waitForTimeout(600);
        const expected = s.order + ". " + s.base + " (" + LEVEL[lang][s.level] + ")";
        const m = await sel.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const sw = document.querySelector("[data-testid=song-switcher]").getBoundingClientRect();
          const hud = document.querySelector("[data-testid=hero-hud]")?.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const range = document.createRange();
          range.selectNodeContents(el);
          const lines = [...range.getClientRects()].filter((q) => q.width > 0);
          const inside = lines.every((q) => q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1);
          const overlapHud = hud ? !(sw.right <= hud.left || sw.left >= hud.right || sw.bottom <= hud.top || sw.top >= hud.bottom) : false;
          return { text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, ellipsis: cs.textOverflow, inside,
            left: sw.left, right: sw.right, top: sw.top, bottom: sw.bottom, height: sw.height, overlapHud, body: document.body.innerText };
        });
        const full = m.text.includes(expected) && m.sw <= m.cw && m.sh <= m.ch && m.inside;
        const layout = m.left >= 0 && m.right <= vp[0] && m.top >= 0 && m.height <= 60 && !m.overlapHud;
        check(tag + ": titles selector #" + s.order + " shows the full title", full && layout,
          JSON.stringify(m.text) + " " + m.sw + "/" + m.cw + " px, height " + m.height.toFixed(1) + (m.overlapHud ? ", overlaps HUD" : ""));
        if (lang === "en") check(tag + ": titles EN practice #" + s.order + " has no French level suffix", !/\((Facile|Intermédiaire)\)/.test(m.body));
        if (s.order === 31 && lang === "en" && vp[0] !== 851) await shot(page, "en-selector-31-" + vp.join("x"));
        await page.locator("[data-testid=song-switcher] button").filter({ hasText: /^(Songs|Chansons|Morceaux)$/ }).first().click();
        await page.locator(".builtin-songs > button").first().waitFor({ timeout: 15000 });
      }
      check(tag + ": titles 0 page errors", errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
  }

  // FR MIDI texts
  {
    const { ctx, page, errors } = await open("fr", [915, 412], "none");
    const btn = page.locator("header button, button.flex.items-center").filter({ hasText: /MIDI/ }).first();
    await page.waitForTimeout(800);
    const text = (await btn.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
    const all = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => b.innerText.replace(/\s+/g, " ").trim()).filter((t) => /MIDI/i.test(t)));
    const midiBtn = all.find((t) => /No MIDI|Aucun/.test(t)) ?? text;
    check("FR MIDI: button without a device is French", /Aucun appareil MIDI/.test(midiBtn) && !/No MIDI/.test(midiBtn), JSON.stringify(all));
    await shot(page, "fr-midi-button-915x412");
    check("FR MIDI: button 0 page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
  {
    const { ctx, page, errors } = await open("fr", [915, 412], "unsupported");
    const btn = page.locator("header button").filter({ hasText: /MIDI/ }).first();
    const target = (await btn.count()) ? btn : page.getByRole("button", { name: /MIDI/ }).first();
    await target.click();
    const dlg = page.locator('[role=dialog]');
    await dlg.first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(300);
    const text = (await dlg.first().innerText()).replace(/\s+/g, " ").trim();
    const english = /No MIDI|This browser|Use Chrome|MIDI is blocked|You can still|Try again|isn't available|MIDI unavailable/i.test(text);
    check("FR MIDI: unsupported dialog is entirely French", !english && /MIDI/.test(text) && /navigateur/i.test(text), text);
    await shot(page, "fr-midi-dialog-915x412");
    check("FR MIDI: dialog 0 page errors", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
} finally {
  await browser.close();
  clearTimeout(guard);
}
writeSync(1, pass + "/" + (pass + fail) + " PASS\n");
process.exit(fail ? 1 : 0);
