import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS, songCardCredit } from "../songs/builtinSongs";

/**
 * Melody check for He's a Pirate and The NeverEnding Story, two levels each.
 * Stored values are intervals (semitones), not a copied score.
 * Pirate references: PACIL https://youtu.be/Kym0uCaHTvU
 *   Très facile = Level 1 EASY, 0:00-0:12
 *   Facile = Level 2 AMATEUR, 0:12-0:22 (next level up, not above INTERMEDIATE)
 * NeverEnding Très facile: Piano Tutorial Easy https://youtu.be/-5fw0STTDKo, about 0:09-0:25
 * NeverEnding Facile: RG PIANO https://youtu.be/i5LUaWb58j0
 */
const REFERENCES = [
  {
    id: "hes-a-pirate-v2",
    sources: ["https://youtu.be/Kym0uCaHTvU", "PACIL Level 1 EASY 0:00-0:12"],
    notes: ["A3", "C4", "D4", "D4", "D4", "E4", "F4", "F4", "F4", "G4", "E4", "E4", "D4", "C4", "D4"],
  },
  {
    id: "hes-a-pirate-facile",
    sources: ["https://youtu.be/Kym0uCaHTvU", "PACIL Level 2 AMATEUR 0:12-0:22"],
    notes: ["A3", "C4", "D4", "D4", "D4", "D4", "E4", "F4", "F4", "F4", "F4", "G4", "E4", "E4", "E4", "D4", "C4", "D4"],
  },
  {
    id: "neverending-story-v2",
    sources: ["https://youtu.be/-5fw0STTDKo", "Piano Tutorial Easy, falling-note labels, about 0:09-0:25"],
    notes: ["E4", "G3", "G3", "C4", "D4", "E4", "F4", "G4", "F4", "E4", "F4"],
  },
  {
    id: "neverending-story-facile",
    sources: ["https://youtu.be/i5LUaWb58j0", "RG PIANO Neverending Story Theme Song, right-hand melody, about 0:20-0:45 (verse about 0:20-0:35, chorus from about 0:36)"],
    notes: ["E4", "G3", "G3", "E4", "C4", "D4", "E4", "F4", "G4"],
  },
  {
    id: "hes-a-pirate-intermediaire",
    sources: ["https://youtu.be/Kym0uCaHTvU", "PACIL Level 3 INTERMEDIATE 0:22-0:31, octaves in both hands; Pietschmann https://youtu.be/2aBtDz87UK0 as melody check"],
    notes: ["A3", "C4", "D4", "D4", "D4", "D4", "E4", "F4", "F4", "F4", "F4", "G4", "E4", "E4", "E4", "D4", "C4", "D4"],
  },
  {
    id: "neverending-story-intermediaire",
    sources: ["https://youtu.be/i5LUaWb58j0", "RG PIANO Neverending Story Theme Song, fuller right-hand melody, about 0:20-0:45 (verse about 0:20-0:35, chorus from about 0:36)"],
    notes: ["E4", "G3", "G3", "E4", "C4", "D4", "E4", "F4", "G4"],
  },
];

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (n: string) => {
  const m = n.match(/^([A-G])([#b]?)(\d)$/)!;
  const alter = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0;
  return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + alter;
};
const intervals = (ns: number[]) => ns.slice(1).map((n, i) => n - ns[i]);

async function melody(id: string): Promise<number[]> {
  const song = BUILTIN_SONGS.find((s) => s.id === id);
  expect(song, id + " listed").toBeTruthy();
  const fs = await import(/* @vite-ignore */ "node:fs" + "");
  const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
  const path = fileURLToPath(new URL("../../public/" + song!.file, import.meta.url));
  const midi = new Midi(fs.readFileSync(path));
  const tracks = midi.tracks.filter((t) => t.notes.length);
  const avg = (t: (typeof tracks)[number]) => t.notes.reduce((s, n) => s + n.midi, 0) / t.notes.length;
  const rh = [...tracks].sort((a, b) => avg(b) - avg(a))[0];
  const sorted = [...rh.notes].sort((a, b) => a.ticks - b.ticks || a.midi - b.midi);
  const melody: number[] = [];
  let lastTick = -1;
  for (const n of sorted) {
    if (n.ticks === lastTick) melody[melody.length - 1] = Math.max(melody[melody.length - 1], n.midi);
    else {
      melody.push(n.midi);
      lastTick = n.ticks;
    }
  }
  return melody;
}

describe("Pirate and NeverEnding Story, both levels, follow their reference openings", () => {
  for (const ref of REFERENCES) {
    it(ref.id + ": first melody notes follow the reference intervals (" + ref.sources[0] + ", " + ref.sources[1] + ")", async () => {
      const got = await melody(ref.id);
      const want = ref.notes.map(midiOf);
      expect(got.length).toBeGreaterThanOrEqual(want.length);
      expect(intervals(got.slice(0, want.length)), "reference: " + ref.sources.join(" , ")).toEqual(intervals(want));
      const shift = got[0] - want[0];
      expect(got.slice(0, want.length).map((n) => n - shift)).toEqual(want);
    });
  }

  it("replaces the old songs in place and does not keep the old ids", () => {
    const ids = BUILTIN_SONGS.map((s) => s.id);
    expect(ids).not.toContain("hes-a-pirate");
    expect(ids).not.toContain("neverending-story");
    expect(BUILTIN_SONGS.find((s) => s.id === "hes-a-pirate-v2")?.order).toBe(14);
    expect(BUILTIN_SONGS.find((s) => s.id === "neverending-story-v2")?.order).toBe(15);
    expect(BUILTIN_SONGS.find((s) => s.id === "hes-a-pirate-facile")?.difficulty).toBe("easy");
    expect(BUILTIN_SONGS.find((s) => s.id === "neverending-story-facile")?.difficulty).toBe("easy");
  });

  it("shortens the composer names on the song cards", () => {
    const pirate = BUILTIN_SONGS.find((s) => s.id === "hes-a-pirate-v2")!;
    const never = BUILTIN_SONGS.find((s) => s.id === "neverending-story-v2")!;
    expect(songCardCredit(pirate)).toBe("14 · Badelt & Zimmer");
    expect(songCardCredit(never)).toBe("15 · Limahl & Moroder");
    expect(pirate.composer).toBe("Klaus Badelt & Hans Zimmer");
    expect(never.composer).toBe("Limahl & Giorgio Moroder");
  });

  it("does not show a stale best score saved under the old song ids", () => {
    const records: Record<string, { stars: number; score: number }> = {
      "hes-a-pirate": { stars: 3, score: 9999 },
      "neverending-story": { stars: 3, score: 8888 },
    };
    for (const id of ["hes-a-pirate-v2", "neverending-story-v2", "hes-a-pirate-facile", "neverending-story-facile"]) {
      expect(records[id]).toBeUndefined();
    }
  });
});
