#!/usr/bin/env node
// Piano Hero 37 - MIDI auto-select check (Playwright, headless Chrome).
//
//   node tests/verify-midi-autoselect.mjs [url] [--shots DIR]
//
// Default url: http://localhost:18847/bach-to-basics/ . Pass the live URL to check production.
// navigator.requestMIDIAccess is replaced by a fake MIDIAccess (before any script runs):
//   1. Pascal's mini PC case: inputs "Midi Through Port-0" then "Digital Keyboard MIDI 1"
//      -> the Digital Keyboard is connected and its name shows on the MIDI button.
//   2. Hot-plug: start with only "Midi Through Port-0", then a statechange adds
//      "Digital Keyboard MIDI 1" -> it gets picked.
//   3. Remembered choice: a manual choice is stored (id + name) and reused on reload;
//      when it is gone, auto-selection picks the Digital Keyboard.
//   4. Blocked MIDI: the message points to brave://settings/content/midiDevices, in FR and EN.
//   Plus: 0 console errors, 0 page errors.
// Exit code 0 = all PASS, 1 = at least one FAIL.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const candidates = [
  process.env.PLAYWRIGHT_MODULE,
  "playwright-core",
  "playwright",
  "/workspace/stage-live/node_modules/playwright-core/index.js",
].filter(Boolean);
let chromium;
for (const c of candidates) {
  try {
    if (c.startsWith("/") && !existsSync(c)) continue;
    const mod = c.startsWith("/") ? require(c) : require(c);
    chromium = mod.chromium ?? mod.default?.chromium;
    if (chromium) break;
  } catch {
    /* try next */
  }
}
if (!chromium) {
  console.error("Playwright not found. Set PLAYWRIGHT_MODULE=/path/to/playwright-core");
  process.exit(2);
}

const args = process.argv.slice(2);
const shotsIdx = args.indexOf("--shots");
const shotsDir = shotsIdx >= 0 ? args[shotsIdx + 1] : null;
const url =
  args.find((a, i) => !a.startsWith("--") && (shotsIdx < 0 || i !== shotsIdx + 1)) ||
  "http://localhost:18847/bach-to-basics/";
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
}

// Installed before page scripts. window.__fakeMidi lets the test plug/unplug ports.
function fakeMidiInit({ ports, blocked }) {
  const mk = (id, name) => {
    const p = {
      id,
      name,
      manufacturer: "",
      version: "",
      type: "input",
      state: "connected",
      connection: "closed",
      onmidimessage: null,
      onstatechange: null,
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return true;
      },
    };
    p.open = async () => {
      p.connection = "open";
      return p;
    };
    p.close = async () => {
      p.connection = "closed";
      return p;
    };
    return p;
  };
  const inputs = new Map();
  const outputs = new Map();
  for (const [id, name] of ports) inputs.set(id, mk(id, name));
  const access = {
    inputs,
    outputs,
    sysexEnabled: false,
    onstatechange: null,
    addEventListener() {},
    removeEventListener() {},
  };
  const fire = (port) => {
    const e = { port, type: "statechange", timeStamp: performance.now() };
    if (typeof access.onstatechange === "function") access.onstatechange(e);
  };
  window.__fakeMidi = {
    names: () => [...inputs.values()].map((p) => p.name),
    plug(id, name) {
      const p = mk(id, name);
      inputs.set(id, p);
      fire(p);
    },
    unplug(id) {
      const p = inputs.get(id);
      if (!p) return;
      inputs.delete(id);
      p.state = "disconnected";
      p.connection = "pending";
      fire(p);
    },
  };
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: async () => {
      if (blocked) throw new DOMException("Permission denied", "SecurityError");
      return access;
    },
  });
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});

async function openPage({ ports = [], blocked = false, lang = "fr", viewport = [412, 915], storage = {}, touch = true }) {
  const ctx = await browser.newContext({
    viewport: { width: viewport[0], height: viewport[1] },
    hasTouch: touch,
    deviceScaleFactor: 1,
  });
  await ctx.addInitScript(fakeMidiInit, { ports, blocked });
  await ctx.addInitScript(
    ({ lang, storage }) => {
      try {
        localStorage.setItem("piano-hero-lang", lang);
        for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
      } catch {}
    },
    { lang, storage }
  );
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(url + (url.includes("?") ? "&" : "?") + "lang=" + lang, { waitUntil: "load" });
  return { ctx, page, errors };
}

const chip = (page) =>
  page.locator('button[title^="Connected:"], button[title^="Connecté"], button[title="Select MIDI input device"], button[aria-label="MIDI unavailable: show why"], button[aria-label^="MIDI indisponible"]').first();

async function chipText(page) {
  const c = chip(page);
  try {
    await c.waitFor({ state: "visible", timeout: 15000 });
  } catch {
    return "(no MIDI button)";
  }
  return (await c.innerText()).replace(/\s+/g, " ").trim();
}

async function waitChip(page, re, timeout = 8000) {
  const end = Date.now() + timeout;
  let t = "";
  while (Date.now() < end) {
    t = await chipText(page);
    if (re.test(t)) return t;
    await page.waitForTimeout(250);
  }
  return t;
}

async function shot(page, name) {
  if (shotsDir) await page.screenshot({ path: shotsDir + "/" + name });
}

const PSS_PORTS = [
  ["t0", "Midi Through Port-0"],
  ["k1", "Digital Keyboard MIDI 1"],
];
const isPicked = (t) => /Digital Keyboard/.test(t) && !/No MIDI device|Aucun/.test(t);

// 1. Main case, portrait + landscape, FR
for (const vp of [
  [412, 915],
  [915, 412],
]) {
  const { ctx, page, errors } = await openPage({ ports: PSS_PORTS, viewport: vp });
  const t = await waitChip(page, /Digital Keyboard/);
  check("1 main " + vp.join("x") + ": Digital Keyboard picked and shown", isPicked(t), 'button "' + t + '"');
  const stored = await page.evaluate(() => localStorage.getItem("b2b-midi-device"));
  await shot(page, "midi-auto-" + vp.join("x") + ".png");
  // menu lists both inputs, the keyboard checked
  await chip(page).evaluate((b) => b.click());
  await page.waitForTimeout(400);
  const menu = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  check(
    "1 main " + vp.join("x") + ": menu lists both inputs",
    /Midi Through Port-0/.test(menu) && /Digital Keyboard MIDI 1/.test(menu),
    "stored=" + stored
  );
  await shot(page, "midi-menu-" + vp.join("x") + ".png");
  check("1 main " + vp.join("x") + ": 0 console/page errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// Portrait phone with touch shows the "turn to landscape" guard over everything:
// also save a 412x915 shot without touch emulation, where the MIDI button is visible.
{
  const { ctx, page } = await openPage({ ports: PSS_PORTS, viewport: [412, 915], touch: false });
  const t = await waitChip(page, /Digital Keyboard/);
  check("1 main 412x915 (no touch, guard hidden): Digital Keyboard shown", isPicked(t), 'button "' + t + '"');
  await shot(page, "midi-auto-412x915-no-touch.png");
  await ctx.close();
}

// 2. Hot-plug
{
  const { ctx, page, errors } = await openPage({ ports: [["t0", "Midi Through Port-0"]] });
  const before = await waitChip(page, /No MIDI device|Aucun appareil/, 6000);
  await page.waitForTimeout(1000);
  const before2 = await chipText(page);
  check(
    "2 hot-plug: only Midi Through at start -> not picked",
    !/Through/.test(before2),
    'button "' + before2 + '" (first "' + before + '")'
  );
  await page.evaluate(() => window.__fakeMidi.plug("k1", "Digital Keyboard MIDI 1"));
  const after = await waitChip(page, /Digital Keyboard/);
  check("2 hot-plug: statechange adds Digital Keyboard -> picked", isPicked(after), 'button "' + after + '"');
  await shot(page, "midi-hotplug-412x915.png");
  // unplug the keyboard -> back to nothing real
  await page.evaluate(() => window.__fakeMidi.unplug("k1"));
  const gone = await waitChip(page, /No MIDI device|Aucun appareil/);
  check("2 hot-plug: unplug -> no real input, button not showing keyboard", !/Digital Keyboard/.test(gone), 'button "' + gone + '"');
  check("2 hot-plug: 0 console/page errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// 3. Remembered choice
{
  const ports = [...PSS_PORTS, ["o2", "Keystation 49"]];
  const { ctx, page, errors } = await openPage({ ports, viewport: [915, 412] });
  await waitChip(page, /Digital Keyboard/);
  await chip(page).evaluate((b) => b.click());
  await page.getByRole("button", { name: "Keystation 49" }).evaluate((b) => b.click());
  const manual = await waitChip(page, /Keystation/);
  const stored = await page.evaluate(() => localStorage.getItem("b2b-midi-device"));
  check(
    "3 remembered: manual choice Keystation 49 kept and stored with id + name",
    /Keystation/.test(manual) && /"id":"o2"/.test(stored ?? "") && /Keystation 49/.test(stored ?? ""),
    'button "' + manual + '" stored=' + stored
  );
  await page.reload({ waitUntil: "load" });
  const again = await waitChip(page, /Keystation/);
  check("3 remembered: reload reuses Keystation 49", /Keystation/.test(again), 'button "' + again + '"');
  await ctx.close();

  // remembered device gone -> fallback to auto (Digital Keyboard)
  const r = await openPage({ ports: PSS_PORTS, storage: { "b2b-midi-device": stored ?? "" } });
  const fb = await waitChip(r.page, /Digital Keyboard/);
  check("3 remembered gone: falls back to Digital Keyboard", isPicked(fb), 'button "' + fb + '"');
  check("3 remembered: 0 console/page errors", errors.length === 0 && r.errors.length === 0, [...errors, ...r.errors].join(" | "));
  await r.ctx.close();

  // legacy storage (old versions stored just the name)
  const l = await openPage({ ports, storage: { "b2b-midi-device": "Keystation 49" } });
  const lg = await waitChip(l.page, /Keystation/);
  check("3 remembered: old name-only storage still reused", /Keystation/.test(lg), 'button "' + lg + '"');
  await l.ctx.close();
}

// 4. Blocked, FR + EN, portrait
for (const lang of ["fr", "en"]) {
  const { ctx, page, errors } = await openPage({ blocked: true, lang, touch: false });
  const t = await chipText(page);
  try {
    await chip(page).evaluate((b) => b.click());
  } catch {}
  await page.waitForTimeout(500);
  const msg = await page
    .locator('[data-testid="midi-problem"]')
    .innerText()
    .catch(() => "(no message)");
  const want = lang === "fr" ? /bloqué/ : /blocked/;
  check(
    "4 blocked " + lang + ": message names brave://settings/content/midiDevices",
    msg.includes("brave://settings/content/midiDevices") && want.test(msg),
    'button "' + t + '" message "' + msg.replace(/\s+/g, " ") + '"'
  );
  const box = await page
    .locator('[data-testid="midi-problem"]')
    .boundingBox()
    .catch(() => null);
  check(
    "4 blocked " + lang + ": message fits in 412 px width",
    !!box && box.x >= 0 && box.x + box.width <= 412,
    box ? "x=" + Math.round(box.x) + " w=" + Math.round(box.width) : "no box"
  );
  await shot(page, "midi-blocked-" + lang + "-412x915.png");
  // the denied request itself logs nothing unexpected? keep only real errors
  check("4 blocked " + lang + ": 0 page errors", errors.filter((e) => e.startsWith("pageerror")).length === 0, errors.join(" | "));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log("\n" + (results.length - failed.length) + "/" + results.length + " PASS");
process.exit(failed.length ? 1 : 0);
