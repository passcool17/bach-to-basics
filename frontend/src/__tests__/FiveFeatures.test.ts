import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import {
  DAYS_KEY,
  RECORDS_KEY,
  TIERS_KEY,
  dailyProgress,
  readRecords,
  recordCompletion,
  type KeyValueStore,
} from "../utils/motivation";
import { PROFILE_KEY, activeProfile, profileKey, setActiveProfile } from "../utils/profiles";
import { upcomingKeys } from "../utils/nextKeyGlow";
import { splitSections } from "../utils/sections";
import {
  ALL_BUILTIN,
  BUILTIN_SONGS,
  WARMUP_SONGS,
  builtinSongByTitle,
} from "../songs/builtinSongs";
import { BUILTIN_SHEETS } from "../songs/builtinSheets";
const RAW = import.meta.glob("../../public/songs/*.musicxml", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const URLS = import.meta.glob("../../public/songs/*.mid", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;
const fs = await import(/* @vite-ignore */ "node:fs" + "");
const pathMod = await import(/* @vite-ignore */ "node:path" + "");
const urlMod = await import(/* @vite-ignore */ "node:url" + "");
const readText = (file: string) =>
  Object.entries(RAW).find(([k]) => k.endsWith("/" + file))?.[1] ?? "";
const readBin = (file: string): ArrayBuffer => {
  const k = Object.keys(URLS).find((k) => k.endsWith("/" + file))!;
  const buf = fs.readFileSync(urlMod.fileURLToPath(new URL(k, import.meta.url)));
  void pathMod;
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
};

import { PSS_KEYS, markTested, testedCount } from "../utils/pssTester";
import { DEFAULT_SETTINGS } from "../store/useAppStore";

function memory(): KeyValueStore & { keys(): string[] } {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    keys: () => [...m.keys()],
  };
}
const day = (d: number) => new Date(2026, 11, d, 12);

describe("1. two local profiles", () => {
  it("defaults to Pascal and keeps his existing unprefixed progress", () => {
    const s = memory();
    s.setItem(
      RECORDS_KEY,
      JSON.stringify({ eternia: { stars: 3, crown: true, accuracy: 100, score: 900 } })
    );
    s.setItem(DAYS_KEY, JSON.stringify({ ["2026-12-22"]: 2 }));
    expect(activeProfile(s)).toBe("pascal");
    expect(profileKey(RECORDS_KEY, s)).toBe(RECORDS_KEY);
    expect(readRecords(s).eternia.stars).toBe(3);
    expect(dailyProgress(s, day(22)).today).toBe(2);
  });

  it("keeps Camille's stars, streak and daily goal separate", () => {
    const s = memory();
    recordCompletion({ songId: "eternia", accuracy: 95, score: 500 }, BUILTIN_SONGS, s, day(22));
    setActiveProfile("camille", s);
    expect(s.getItem(PROFILE_KEY)).toBe("camille");
    expect(readRecords(s)).toEqual({});
    expect(dailyProgress(s, day(22)).today).toBe(0);
    recordCompletion(
      { songId: "auld-lang-syne", accuracy: 70, score: 100 },
      BUILTIN_SONGS,
      s,
      day(22)
    );
    expect(Object.keys(readRecords(s))).toEqual(["auld-lang-syne"]);
    expect(dailyProgress(s, day(22)).today).toBe(1);
    expect(s.getItem(RECORDS_KEY + ":camille")).toBeTruthy();
    setActiveProfile("pascal", s);
    expect(Object.keys(readRecords(s))).toEqual(["eternia"]);
    expect(dailyProgress(s, day(22)).today).toBe(1);
    expect(readRecords(s).eternia.score).toBe(500);
  });

  it("keeps tier celebrations per profile", () => {
    const s = memory();
    s.setItem(TIERS_KEY, JSON.stringify(["very-easy"]));
    setActiveProfile("camille", s);
    s.setItem(profileKey(TIERS_KEY, s), JSON.stringify([]));
    setActiveProfile("pascal", s);
    expect(JSON.parse(s.getItem(TIERS_KEY)!)).toEqual(["very-easy"]);
  });
});

describe("2. next key glow", () => {
  const notes = [
    { midi: 60, startSeconds: 1.0, hand: "right" as const },
    { midi: 48, startSeconds: 1.3, hand: "left" as const },
    { midi: 64, startSeconds: 2.0, hand: "right" as const },
  ];
  it("lights only keys starting within the next 0.5 s", () => {
    expect([...upcomingKeys(notes, 0.9).keys()]).toEqual([60, 48]);
    expect([...upcomingKeys(notes, 0.2).keys()]).toEqual([]);
    expect([...upcomingKeys(notes, 1.0).keys()]).toEqual([48]);
  });
  it("skips notes already started and the hand that is not practised", () => {
    expect([...upcomingKeys(notes, 0.9, { activeHands: new Set(["right"]) }).keys()]).toEqual([60]);
  });
  it("applies the transpose", () => {
    expect([...upcomingKeys(notes, 0.9, { transpose: 2 }).keys()]).toEqual([62, 50]);
  });
  it("is off by default", () => {
    expect(DEFAULT_SETTINGS.nextKeyGlow).toBe(false);
  });
});

describe("3. guided sections", () => {
  const mk = (measures: number, notesPerMeasure = 4, beats = 4, bpm = 60) => {
    const secPerBeat = 60 / bpm;
    const notes = [];
    for (let m = 0; m < measures; m++)
      for (let k = 0; k < notesPerMeasure; k++) {
        const start = (m * beats + (k * beats) / notesPerMeasure) * secPerBeat;
        notes.push({
          startSeconds: start,
          endSeconds: start + (beats / notesPerMeasure) * secPerBeat * 0.9,
        });
      }
    return {
      notes,
      timeSignatures: [{ tick: 0, numerator: beats, denominator: 4 }],
      tempoMap: [{ tick: 0, bpm }],
      ppq: 480,
      totalDuration: measures * beats * secPerBeat,
    };
  };
  it("splits a long song into 4 sections and a short one into 3", () => {
    expect(splitSections(mk(8))).toHaveLength(4);
    expect(splitSections(mk(4, 4))).toHaveLength(3);
  });
  it("covers the whole song with contiguous sections on measure lines", () => {
    const doc = mk(8);
    const secs = splitSections(doc);
    expect(secs[0].start).toBe(0);
    expect(secs[secs.length - 1].end).toBeCloseTo(doc.totalDuration, 5);
    for (let i = 1; i < secs.length; i++)
      expect(secs[i].start).toBeLessThan(secs[i - 1].end + 1e-6);
    for (const s of secs.slice(1)) {
      const line = s.start + 0.02;
      expect(Math.abs(line / 4 - Math.round(line / 4))).toBeLessThan(0.01);
    }
  });
  it("never cuts through a sounding note", () => {
    const doc = mk(8);
    // a long note across the middle measure line
    doc.notes.push({ startSeconds: 15.5, endSeconds: 17 });
    for (const s of splitSections(doc).slice(1)) {
      const t = s.start + 0.02;
      for (const n of doc.notes)
        expect(n.startSeconds < t - 1e-3 && n.endSeconds > t + 1e-3).toBe(false);
    }
  });
  it("returns nothing for an empty song", () => {
    expect(splitSections({ ...mk(4), notes: [] })).toEqual([]);
  });
});

describe("4. warm-ups", () => {
  it("adds 4 warm-ups and keeps the 37 songs", () => {
    expect(BUILTIN_SONGS).toHaveLength(37);
    expect(WARMUP_SONGS).toHaveLength(4);
    expect(WARMUP_SONGS.map((w) => w.title)).toEqual([
      "C Major Scale (1 octave)",
      "5-Finger Warm-up",
      "Basic Chords (C-F-G-C)",
      "Two-Hand Independence",
    ]);
    expect(builtinSongByTitle("5-Finger Warm-up")?.id).toBe("warmup-five-finger");
    expect(new Set(ALL_BUILTIN.map((s) => s.title)).size).toBe(41);
  });
  it("ships .mid and .musicxml within C2-C5, 30-60 s, with a sheet entry", () => {
    const step: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    for (const w of WARMUP_SONGS) {
      const midi = new Midi(readBin(w.file));
      const notes = midi.tracks.flatMap((t) => t.notes);
      expect(notes.length, w.id).toBeGreaterThan(10);
      expect(Math.min(...notes.map((n) => n.midi)), w.id).toBeGreaterThanOrEqual(36);
      expect(Math.max(...notes.map((n) => n.midi)), w.id).toBeLessThanOrEqual(72);
      expect(midi.duration, w.id).toBeGreaterThanOrEqual(30);
      expect(midi.duration, w.id).toBeLessThanOrEqual(60);
      expect(BUILTIN_SHEETS).toContainEqual([w.title, w.sheet]);
      const xml = readText(w.sheet!);
      const xs = [...xml.matchAll(/<pitch>([\s\S]*?)<\/pitch>/g)].map(([, p]) => {
        const get = (tag: string) => p.match(new RegExp("<" + tag + ">([^<]+)<"))?.[1];
        return 12 * (Number(get("octave")) + 1) + step[get("step")!] + Number(get("alter") ?? 0);
      });
      expect(xs.length, w.id).toBe(notes.length);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(36);
      expect(Math.max(...xs)).toBeLessThanOrEqual(72);
    }
  });
  it("a finished warm-up counts toward the daily goal of the active profile", () => {
    const s = memory();
    expect(dailyProgress(s, day(22)).today).toBe(0);
    recordCompletion(
      { songId: "warmup-c-major-scale", accuracy: 90, score: 300 },
      BUILTIN_SONGS,
      s,
      day(22)
    );
    expect(dailyProgress(s, day(22)).today).toBe(1);
    expect(dailyProgress(s, day(22)).streak).toBe(1);
    expect(readRecords(s)["warmup-c-major-scale"].stars).toBe(2);
  });
});

describe("5. PSS-A50 tester", () => {
  it("tracks the 37 keys C2-C5 and ignores keys outside", () => {
    let t = new Set<number>();
    for (let m = 36; m <= 72; m++) t = markTested(t, m);
    t = markTested(t, 35);
    t = markTested(t, 73);
    t = markTested(t, 60);
    expect(PSS_KEYS).toBe(37);
    expect(testedCount(t)).toBe(37);
    expect(testedCount(markTested(new Set(), 36))).toBe(1);
  });
});
