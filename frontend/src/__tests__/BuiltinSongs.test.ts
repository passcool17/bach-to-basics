import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS } from "../songs/builtinSongs";
import { BUILTIN_SHEETS } from "../songs/builtinSheets";
import { assignHandsToTracks } from "../utils/handAssignment";

const FILES = import.meta.glob("../../public/songs/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const URLS = import.meta.glob("../../public/songs/*.mid", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;
const BINS: Record<string, ArrayBuffer> = {};
for (const k of Object.keys(URLS)) {
  const fs = await import(/* @vite-ignore */ "node:fs" + "");
  const path = await import(/* @vite-ignore */ "node:path" + "");
  const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
  void path;
  const file = fileURLToPath(new URL(k, import.meta.url));
  const buf = fs.readFileSync(file);
  BINS[k] = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}
const existsSync = (p: string) =>
  Object.keys(FILES).some((k) => k.endsWith("/" + p)) ||
  Object.keys(BINS).some((k) => k.endsWith("/" + p));
const readFileSync = (p: string, _enc?: string): ArrayBuffer | string => {
  const b = Object.entries(BINS).find(([k]) => k.endsWith("/" + p));
  if (b && _enc === undefined) return b[1];
  const t = Object.entries(FILES).find(([k]) => k.endsWith("/" + p));
  return t ? t[1] : "";
};
const resolve = (_a: string, p: string) => p;

const NEW_TITLES = [
  "Mary Had a Little Lamb",
  "Alouette, gentille alouette",
  "À la claire fontaine",
  "London Bridge Is Falling Down",
  "Row, Row, Row Your Boat",
  "When the Saints Go Marching In",
  "Scarborough Fair",
  "We Wish You a Merry Christmas",
  "O Come, All Ye Faithful (Adeste Fideles)",
  "New World Symphony — Largo",
  "Swan Lake — Theme",
  "Morning Mood",
  "Ave Maria",
  "Gnossienne No. 1",
  "Prelude in E Minor, Op. 28 No. 4",
  "Air on the G String",
  "Spring — Four Seasons",
];
const UNTOUCHED: Record<string, string> = {
  "eternia.mid": "03b291051f0d1a28",
  "eternia.musicxml": "9adf79d2d011c28b",
  "auld-lang-syne.mid": "6f7e5b5539f6e41c",
  "auld-lang-syne.musicxml": "48f625d6a02c2457",
};
/** Tags balance and the document is a partwise score */
function wellFormed(xml: string): boolean {
  const stack: string[] = [];
  let ok = xml.includes("<score-partwise");
  for (const [, close, name, selfClose] of xml.matchAll(/<(\/?)([A-Za-z][\w-]*)[^<>]*?(\/?)>/g)) {
    if (selfClose) continue;
    if (!close) stack.push(name);
    else if (stack.pop() !== name) ok = false;
  }
  return ok && stack.length === 0;
}

describe("Piano Hero 37 built-in songs", () => {
  it("has 43 songs, Eternia and Auld Lang Syne first, numbered in order", () => {
    expect(BUILTIN_SONGS).toHaveLength(43);
    expect(BUILTIN_SONGS.slice(0, 2).map((s) => s.id)).toEqual(["eternia", "auld-lang-syne"]);
    expect(BUILTIN_SONGS.map((s) => s.order)).toEqual(Array.from({ length: 43 }, (_, i) => i + 1));
    expect(new Set(BUILTIN_SONGS.map((s) => s.title)).size).toBe(43);
    expect(new Set(BUILTIN_SONGS.map((s) => s.id)).size).toBe(43);
    for (const title of NEW_TITLES) expect(BUILTIN_SONGS.map((s) => s.title)).toContain(title);
  });

  it("groups the songs by difficulty: very easy 1-15, easy 16-30, intermediate 31-43", () => {
    expect(BUILTIN_SONGS.map((s) => s.difficulty)).toEqual([
      ...Array(15).fill("very-easy"),
      ...Array(15).fill("easy"),
      ...Array(13).fill("intermediate"),
    ]);
  });

  it("ships a .mid and a two-staff .musicxml for every song, with a sheet entry", () => {
    for (const s of BUILTIN_SONGS) {
      expect(existsSync(s.file), s.file).toBe(true);
      expect(BUILTIN_SHEETS).toContainEqual([s.title, s.sheet]);
      const xml = readFileSync("songs/" + s.id + ".musicxml", "utf8") as string;
      expect(wellFormed(xml), s.id).toBe(true);
    }
  });

  it("every written note of the 17 new MusicXML files is on C2-C5", () => {
    const step: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    for (const s of BUILTIN_SONGS.filter((x) => NEW_TITLES.includes(x.title))) {
      const xml = readFileSync("songs/" + s.id + ".musicxml", "utf8") as string;
      const midis = [...xml.matchAll(/<pitch>([\s\S]*?)<\/pitch>/g)].map(([, p]) => {
        const get = (tag: string) => p.match(new RegExp("<" + tag + ">([^<]+)<"))?.[1];
        return 12 * (Number(get("octave")) + 1) + step[get("step")!] + Number(get("alter") ?? 0);
      });
      expect(midis.length, s.id).toBeGreaterThan(10);
      expect(Math.min(...midis), s.id).toBeGreaterThanOrEqual(36);
      expect(Math.max(...midis), s.id).toBeLessThanOrEqual(72);
    }
  });

  it("new arrangements last about 35-55 seconds and have both hands", () => {
    for (const s of BUILTIN_SONGS.filter((x) => NEW_TITLES.includes(x.title))) {
      const midi = new Midi(readFileSync(s.file) as ArrayBuffer);
      expect(midi.duration, s.id).toBeGreaterThanOrEqual(33);
      expect(midi.duration, s.id).toBeLessThanOrEqual(56);
      expect(midi.tracks.filter((t) => t.notes.length).length, s.id).toBe(2);
    }
  });

  it("leaves Eternia and Auld Lang Syne byte for byte as they were", async () => {
    const fs = await import(/* @vite-ignore */ "node:fs" + "");
    const crypto = await import(/* @vite-ignore */ "node:crypto" + "");
    const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
    for (const [file, hash] of Object.entries(UNTOUCHED)) {
      const path = fileURLToPath(new URL("../../public/songs/" + file, import.meta.url));
      const sha = crypto.createHash("sha256").update(fs.readFileSync(path)).digest("hex");
      expect(sha.slice(0, 16), file).toBe(hash);
    }
  });

  it("no longer ships the files of the replaced songs", () => {
    expect(existsSync("songs/eternia.mid")).toBe(true);
    for (const id of [
      "passacaglia",
      "experience",
      "chopin-waltz-op69-no2",
      "cold-skin",
      "comptine-dun-autre-ete",
      "pain",
      "hijo-de-la-luna",
      "bach-prelude-c-bwv846",
      "una-mattina",
    ]) {
      expect(existsSync("songs/" + id + ".mid"), id).toBe(false);
      expect(existsSync("songs/" + id + ".musicxml"), id).toBe(false);
    }
  });

  for (const song of BUILTIN_SONGS) {
    describe(song.order + ". " + song.title, () => {
      const path = resolve("", song.file);
      it("MIDI file exists and parses", () => {
        expect(existsSync(path)).toBe(true);
        const midi = new Midi(readFileSync(path) as ArrayBuffer);
        expect(midi.tracks.length).toBeGreaterThanOrEqual(2);
      });
      it("every note is on the 37 keys C2-C5 (MIDI 36-72)", () => {
        const midi = new Midi(readFileSync(path) as ArrayBuffer);
        const notes = midi.tracks.flatMap((t) => t.notes);
        expect(notes.length).toBeGreaterThan(0);
        const out = notes.filter((n) => n.midi < 36 || n.midi > 72);
        expect(out.map((n) => n.midi)).toEqual([]);
      });
      it("has a left-hand track and a right-hand track, both non-empty", () => {
        const midi = new Midi(readFileSync(path) as ArrayBuffer);
        const perTrack = midi.tracks.map((t) => t.notes.map((n) => n.midi));
        const hands = assignHandsToTracks(perTrack);
        const left = perTrack.filter((_, i) => hands[i] === "left").flat();
        const right = perTrack.filter((_, i) => hands[i] === "right").flat();
        expect(left.length).toBeGreaterThan(0);
        expect(right.length).toBeGreaterThan(0);
        expect(song.leftHand).toBe("#4fc3dc");
        expect(song.rightHand).toBe("#f2d21b");
      });
      it("has a musical tempo", () => {
        const midi = new Midi(readFileSync(path) as ArrayBuffer);
        expect(midi.header.tempos.length).toBeGreaterThan(0);
        const bpm = midi.header.tempos[0].bpm;
        expect(bpm).toBeGreaterThanOrEqual(50);
        expect(bpm).toBeLessThanOrEqual(160);
      });
      it("ships a grand-staff sheet whose notes match the MIDI range", () => {
        const sheet = BUILTIN_SHEETS.find(([t]) => t === song.title) ?? BUILTIN_SHEETS.find(([t]) => song.title.includes(t));
        expect(sheet, "sheet entry for " + song.title).toBeTruthy();
        const xmlPath = resolve("", sheet![1]);
        expect(existsSync(xmlPath)).toBe(true);
        const xml = readFileSync(xmlPath, "utf8") as string;
        expect(xml).toContain("<score-partwise");
        if (song.order >= 3) {
          expect(xml).toContain("<staves>2</staves>");
          expect(xml).toContain("<sign>G</sign>");
          expect(xml).toContain("<sign>F</sign>");
          const midi = new Midi(readFileSync(path) as ArrayBuffer);
          const midiCount = midi.tracks.flatMap((t) => t.notes).length;
          // a note split across a bar line is written as tied pieces: count only note starts
          const xmlNotes =
            (xml.match(/<pitch>/g) ?? []).length - (xml.match(/<tie type="stop"/g) ?? []).length;
          expect(xmlNotes).toBe(midiCount);
          expect(song.sheet).toBe(sheet![1]);
        }
      });
    });
  }
});
