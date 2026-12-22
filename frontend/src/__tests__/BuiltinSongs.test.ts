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

describe("Piano Hero 37 built-in songs", () => {
  it("has 20 songs in Pascal's difficulty order", () => {
    expect(BUILTIN_SONGS.map((s) => s.id)).toEqual([
      "eternia",
      "auld-lang-syne",
      "au-clair-de-la-lune",
      "frere-jacques",
      "twinkle-twinkle-little-star",
      "happy-birthday",
      "ode-to-joy",
      "jingle-bells",
      "brahms-lullaby",
      "silent-night",
      "amazing-grace",
      "greensleeves",
      "gymnopedie-no-1",
      "fur-elise",
      "canon-in-d",
      "van-gogh",
      "minuet-in-g-major",
      "je-te-laisserai-des-mots",
      "clair-de-lune",
      "moonlight-sonata",
    ]);
    expect(BUILTIN_SONGS.map((s) => s.order)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    ]);
    expect(new Set(BUILTIN_SONGS.map((s) => s.title)).size).toBe(20);
  });

  it("groups the songs by difficulty: very easy 1-7, easy 8-14, intermediate 15-20", () => {
    const levels = BUILTIN_SONGS.map((s) => s.difficulty);
    expect(levels).toEqual([
      ...Array(7).fill("very-easy"),
      ...Array(7).fill("easy"),
      ...Array(6).fill("intermediate"),
    ]);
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
        const sheet = BUILTIN_SHEETS.find(([t]) => song.title.includes(t) || t === song.title);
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
