import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS, songCardCredit } from "../songs/builtinSongs";

/**
 * Melody check for the two songs added on Dec 29, 2026.
 * Each reference is the interval sequence (semitones between consecutive melody notes)
 * of the recognisable opening, read from public letter-note references (URLs below).
 * Only intervals are stored, not a copied file.
 */
const REFERENCES = [
  {
    id: "hes-a-pirate",
    // Main theme hook in D minor: A C D D | D E F F | F G E E | D C D
    sources: [
      "https://latouchemusicale.com/en/pirates-of-the-caribbean-piano-notes-letters/",
      "https://www.youtube.com/watch?v=7cQDcFixvjo",
    ],
    notes: ["A3", "C4", "D4", "D4", "D4", "E4", "F4", "F4", "F4", "G4", "E4", "E4", "D4", "C4", "D4"],
  },
  {
    id: "neverending-story",
    // Verse "Turn around, look at what you see": E4 G3 G3 | C4 D4 E4 F4 G4 F4 E4 F4 E4 D4 E4 D4 C4
    sources: [
      "https://www.notationsworld.com/never-ending-story-piano-notes.html",
      "https://www.youtube.com/watch?v=txJJo40NERc",
    ],
    notes: ["E4", "G3", "G3", "C4", "D4", "E4", "F4", "G4", "F4", "E4", "F4", "E4", "D4", "E4", "D4", "C4"],
  },
];

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (n: string) => {
  const m = n.match(/^([A-G])(#?)(\d)$/)!;
  return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] ? 1 : 0);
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
  return [...rh.notes].sort((a, b) => a.ticks - b.ticks).map((n) => n.midi);
}

describe("He's a Pirate and The NeverEnding Story open with the recognisable melody", () => {
  for (const ref of REFERENCES) {
    it(ref.id + ": first " + ref.notes.length + " melody notes follow the reference intervals (" + ref.sources[0] + ")", async () => {
      const got = await melody(ref.id);
      const want = ref.notes.map(midiOf);
      expect(got.length).toBeGreaterThanOrEqual(want.length);
      expect(intervals(got.slice(0, want.length)), "reference: " + ref.sources.join(" , ")).toEqual(intervals(want));
      // same pitch classes as the reference (transposition allowed, contour must match)
      const shift = got[0] - want[0];
      expect(got.slice(0, want.length).map((n) => n - shift)).toEqual(want);
    });
  }

  it("shortens the two composer names on the song cards", () => {
    const pirate = BUILTIN_SONGS.find((s) => s.id === "hes-a-pirate")!;
    const never = BUILTIN_SONGS.find((s) => s.id === "neverending-story")!;
    expect(songCardCredit(pirate)).toBe("14 · Badelt & Zimmer");
    expect(songCardCredit(never)).toBe("15 · Limahl & Moroder");
    expect(pirate.composer).toBe("Klaus Badelt & Hans Zimmer");
    expect(never.composer).toBe("Limahl & Giorgio Moroder");
  });
});
