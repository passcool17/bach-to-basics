// APD-24: no request to a server write endpoint (/api) on the static GitHub Pages build.
// Goes through every import / export / fingering entry point at 1340x800 and 1366x768.
// fresh profile, service workers allowed and blocked.
// Usage: node tests/verify-no-api-405.mjs <baseUrl> [--shots DIR]
import { chromium } from "/workspace/stage-live/node_modules/playwright-core/index.mjs";
import { mkdirSync, writeSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const si = args.indexOf("--shots");
const shots = si >= 0 ? args[si + 1] : null;
const portrait = args.includes("--portrait");
const base = args.find((a, i) => !a.startsWith("--") && (si < 0 || i !== si + 1));
if (!base) { console.log("usage: node verify-no-api-405.mjs <url>"); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
const REF = "/workspace/games/references/eternia-rmx/";
const SONGS = new URL("../frontend/public/songs/", import.meta.url).pathname;
const EXPORT_BTN = `[aria-label="Export current score"], [aria-label="Exporter la partition actuelle"]`;
let pass = 0, fail = 0;
const info = (m) => writeSync(1, "INFO " + m + "\n");
const check = (name, ok, detail = "") => { ok ? pass++ : fail++; writeSync(1, (ok ? "PASS " : "FAIL ") + name + (detail !== "" ? " — " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "") + "\n"); };
const guard = setTimeout(() => { writeSync(1, "FAIL global timeout\n"); process.exit(1); }, 175000);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

const files = {
  pdf: { name: "Eternia-piano-solo.pdf", mimeType: "application/pdf", buffer: readFileSync(REF + "Eternia-piano-solo-rmxmusicprojects.pdf") },
  png: { name: "eternia-page-1.png", mimeType: "image/png", buffer: readFileSync(REF + "page-1.png") },
  mp3: null,
  abc: { name: "tune.abc", mimeType: "text/plain", buffer: Buffer.from("X:1\nT:Test tune\nM:4/4\nL:1/4\nK:C\nC D E F | G A B c |\n") },
  xml: { name: "frere-jacques.musicxml", mimeType: "application/xml", buffer: readFileSync(SONGS + "frere-jacques.musicxml") },
  mid: { name: "my-import.mid", mimeType: "audio/midi", buffer: readFileSync(SONGS + "frere-jacques.mid") },
};

async function run(swMode) {
  const tag = "sw-" + swMode;
  const viewport = portrait ? { width: 412, height: 915 } : swMode === "block" && !args.includes("--size=1340x800") ? { width: 1366, height: 768 } : { width: 1340, height: 800 };
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: portrait ? 2.625 : 1, isMobile: portrait, hasTouch: portrait || viewport.width === 1340, serviceWorkers: swMode, acceptDownloads: true });
  const page = await ctx.newPage();
  const origin = new URL(base).origin;
  const bad = [];
  const consoleErrors = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.origin === origin && r.method() !== "GET" && r.method() !== "HEAD") bad.push(r.method() + " " + u.pathname);
  });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.origin === origin && r.status() >= 400) bad.push(r.status() + " " + r.request().method() + " " + u.pathname);
  });
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => consoleErrors.push("pageerror " + String(e).slice(0, 160)));

  const toast = async () => (await page.locator('[role=alert]').allTextContents()).join(" | ").replace(/\s+/g, " ").slice(0, 200);
  const dismiss = async () => { const b = page.locator('[aria-label="Dismiss error"]'); if (await b.count()) await b.first().click().catch(() => {}); };
  // Every launch opens the song picker; close it to reach the normal play view.
  const closeStartPicker = async () => {
    const close = page.locator('[data-testid="start-song-picker-close"]');
    await close.waitFor({ state: "attached", timeout: 20000 });
    if (portrait) await close.evaluate((el) => el.click());
    else await close.click({ timeout: 20000 });
    await close.waitFor({ state: "detached", timeout: 20000 });
  };
  const home = async () => {
    await page.goto(base + (base.includes("?") ? "&" : "?") + "lang=fr", { waitUntil: "load" });
    await closeStartPicker();
    await page.waitForTimeout(1000);
  };
  const importFromHome = async (f) => {
    await home();
    const input = page.locator('input[type=file]:not([accept=".json,application/json"])').first();
    // A reloaded page restores the previous song; importing another file then
    // requires Advanced controls.
    if (!(await input.count())) {
      const closePicker = page.locator('[data-testid="start-song-picker-close"]');
      await page.locator('[data-testid=hero-hud], input[type=file]:not([accept=".json,application/json"])').first().waitFor({ state: "attached", timeout: 10000 }).catch(() => {});
      if (await closePicker.count()) await closePicker.evaluate((el) => el.click());
    }
    if (!(await input.count())) {
      await page.locator('[aria-label="Open settings"], [aria-label="Ouvrir les réglages"]').first().evaluate((el) => el.click());
      const advanced = page.locator('button[aria-label="Advanced controls"], button[aria-label="Fonctions avancées"]').first();
      await advanced.waitFor({ state: "attached", timeout: 10000 });
      await advanced.evaluate((el) => el.click());
      await page.waitForTimeout(300);
      await page.locator('[aria-label="Close settings"], [aria-label="Fermer les réglages"]').first().evaluate((el) => el.click());
      await input.waitFor({ state: "attached", timeout: 10000 });
    }
    await input.setInputFiles(f);
    await page.waitForTimeout(1500);
  };
  const step = async (name, fn) => {
    writeSync(1, "STEP " + tag + " " + name + "\n");
    const before = bad.length;
    let note = "";
    try { note = (await fn()) ?? ""; } catch (e) { note = "ERR " + String(e).slice(0, 120); }
    await page.waitForTimeout(1500);
    const t = await toast();
    const nb = bad.slice(before);
    const rawErr = /Error:|erreur 405|Server error|\b405\b/i.test(t);
    if (rawErr) nb.push("raw error toast");
    if (name.startsWith("import PDF") && !/n'est pas offert dans la version en ligne|isn't available in the online version/.test(t)) nb.push("PDF message missing");
    check(tag + " " + name, nb.length === 0 && !note.startsWith("ERR"), (nb.length ? nb.join(", ") : "no /api write") + " | toast: " + (t || "-") + (note ? " | " + note : ""));
    if (shots) await page.screenshot({ path: shots + "/" + (portrait ? "portrait-" : "landscape-") + tag + "-" + name.replace(/[^a-z0-9]+/gi, "_") + ".png" }).catch(() => {});
    await dismiss();
  };

  if (portrait) {
    await step("import PDF (sheet scan)", () => importFromHome(files.pdf));
    await step("import PNG (photo of sheet)", async () => { await importFromHome(files.png); const b = page.locator('[data-testid=scan-crop]').getByRole("button", { name: /^(Read selection|Lire la sélection)$/ }); await b.first().waitFor({ state: "attached", timeout: 10000 }); await b.first().evaluate((el) => el.click()); await page.locator('[data-testid=scan-crop]').waitFor({ state: "detached", timeout: 10000 }); });
    await step("import MusicXML", async () => { await importFromHome(files.xml); await page.waitForTimeout(3000); });
    check(tag + " 0 console errors", consoleErrors.length === 0, consoleErrors.slice(0, 6).join(" || "));
    await ctx.close();
    return;
  }
  // mp3 fixture: short silent mp3 made in the page? Use a tiny valid mp3 from ffmpeg if present
  await step("import PDF (sheet scan)", () => importFromHome(files.pdf));
  await step("import PNG (photo of sheet)", async () => {
    await importFromHome(files.png);
    // crop dialog: confirm with its main button if shown
    const dlg = page.locator('[data-testid=scan-crop]');
    if (await dlg.count()) {
      const btns = await dlg.locator("button").allTextContents();
      const ok = dlg.getByRole("button", { name: /Read|Lire|Use|Utiliser|OK|Continue|Continuer/ }).first();
      if (await ok.count()) await ok.click();
      return "crop buttons: " + btns.join("/");
    }
  });
  if (files.mp3) await step("import MP3 (audio)", () => importFromHome(files.mp3));
  await step("import ABC", () => importFromHome(files.abc));
  const duration = async () => (await page.locator('[aria-label="total duration"]').first().textContent().catch(() => "?")) ?? "?";
  const sheetDrawn = async () => page.locator("[data-sheet-host] svg, .at-surface svg").count();
  await step("import MusicXML", async () => { await importFromHome(files.xml); await page.waitForTimeout(3000); const d = await duration(); info(tag + " MusicXML import -> duration " + d + (d.trim() === "0:00" ? " (NO NOTES)" : "")); return "duration " + d; });
  await step("import MIDI", async () => { await importFromHome(files.mid); await page.waitForTimeout(3000); });
  
  // Exports + fingering on a loaded MusicXML song
  const openExport = async () => {
    // Export lives in the advanced controls: turn them on in Settings
    if (!(await page.locator(EXPORT_BTN).count())) {
      await page.locator(`[aria-label="Open settings"], [aria-label="Ouvrir les réglages"]`).first().evaluate((el) => el.click());
      await page.waitForTimeout(500);
      const row = page.locator('button[aria-label="Advanced controls"], button[aria-label="Fonctions avancées"]').first();
      await row.scrollIntoViewIfNeeded();
      await row.click();
      await page.waitForTimeout(300);
      await page.locator(`[aria-label="Close settings"], [aria-label="Fermer les réglages"]`).first().click();
      await page.waitForTimeout(400);
    }
    const b = page.locator(EXPORT_BTN).first();
    await b.click({ timeout: 5000 });
    await page.waitForTimeout(400);
  };
  const clickItem = async (label) => {
    const it = page.getByText(label, { exact: typeof label === "string" }).first();
    await it.click({ timeout: 5000 });
    await page.waitForTimeout(2500);
  };
  const loadXml = async () => { await importFromHome(files.xml); await page.waitForTimeout(3500); };
  await step("export MusicXML", async () => { await loadXml(); await openExport(); await clickItem("MusicXML"); });
  await step("export MusicXML (transpose on)", async () => {
    await loadXml();
    // transpose via store if exposed, else skip
    await page.keyboard.press("Escape");
    const sb = page.locator(`[aria-label="Open settings"], [aria-label="Ouvrir les réglages"]`).first();
    await sb.evaluate((el) => el.click()); // header can be scrolled sideways on phone landscape
    await page.waitForTimeout(500);
    const slider = page.locator('[aria-label="Transpose in semitones"], [aria-label^="Transposer"]').first();
    await slider.scrollIntoViewIfNeeded();
    await slider.focus();
    await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
    const tv = await slider.getAttribute("aria-valuetext");
    await page.locator(`[aria-label="Close settings"], [aria-label="Fermer les réglages"]`).first().click();
    await page.waitForTimeout(400);
    const ok = tv;
    await openExport(); await clickItem("MusicXML");
    return "transpose: " + ok;
  });
  await step("export PDF", async () => { await loadXml(); await openExport(); await clickItem(/^(PDF sheet music|Partition PDF)$/); });
  await step("export MP3", async () => { await loadXml(); await openExport(); await clickItem(/^(MP3 audio|Audio MP3)$/); await page.waitForTimeout(4000); });
  await step("generate fingering", async () => {
    await loadXml();
    await page.locator(`[aria-label="Open settings"], [aria-label="Ouvrir les réglages"]`).first().evaluate((el) => el.click());
    await page.waitForTimeout(800);
    const g = page.getByRole("button", { name: /^(Generate|Générer)$/ }).first();
    await g.scrollIntoViewIfNeeded();
    await g.click({ timeout: 5000 });
    await page.waitForTimeout(2500);
  });
  // open a saved MIDI import from the library (fetchMusicXml on reopen)
  if (process.env.WITH_LIBRARY) await step("reopen saved MIDI import from library", async () => {
    await importFromHome(files.mid);
    await page.waitForTimeout(2000);
    await home();
    let card = page.locator('[data-testid="recent-songs"] button').filter({ hasText: "my-import" }).first();
    let where = "recent songs";
    if (!(await card.count())) {
      const lib = page.locator('[data-testid="mode-library"]').first();
      if (await lib.count()) { await lib.evaluate((el) => el.click()); await page.waitForTimeout(1000); }
      card = page.locator('[data-testid="song-card"]').filter({ hasText: "my-import" }).first();
      where = "library";
    }
    if (!(await card.count())) return "no saved card";
    await card.evaluate((el) => (el.querySelector("button") || el).click());
    await page.waitForTimeout(3000);
    return "reopened from " + where;
    await page.waitForTimeout(3000);
  });
  check(tag + " 0 console errors", consoleErrors.length === 0, consoleErrors.slice(0, 6).join(" || "));
  await ctx.close();
}

// make a tiny mp3 with ffmpeg
import { execSync } from "node:child_process";
try {
  execSync("ffmpeg -loglevel error -y -f lavfi -i sine=frequency=432:duration=2 -ac 1 /tmp/fix405-tone.mp3");
  files.mp3 = { name: "tone.mp3", mimeType: "audio/mpeg", buffer: readFileSync("/tmp/fix405-tone.mp3") };
} catch { writeSync(1, "note: no mp3 fixture\n"); }

const only = (args.find((a) => a.startsWith("--sw=")) || "").slice(5);
if (only !== "block") await run("allow");
if (only !== "allow") await run("block");
await browser.close();
clearTimeout(guard);
writeSync(1, "RESULT " + pass + " passed, " + fail + " failed\n");
process.exit(fail ? 1 : 0);
