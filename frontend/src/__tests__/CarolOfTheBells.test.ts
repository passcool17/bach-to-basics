import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS, songCardCredit } from "../songs/builtinSongs";
import { titleWithLevel } from "../songs/songTitles";

// Rousseau, "Carol of the Bells (Christmas Piano Cover)", https://youtu.be/Z3bNAvaQihA
// Opening ostinato heard from about 0:05: Bb A Bb G (G minor), brought down one octave.
const REFERENCE = "https://youtu.be/Z3bNAvaQihA (Rousseau, about 0:05-0:10)";
const OPENING = [70, 69, 70, 67]; // Bb4 A4 Bb4 G4
const ENTRIES = [
  { id: "carol-of-the-bells", difficulty: "very-easy", order: 16, after: "neverending-story-v2" },
  { id: "carol-of-the-bells-facile", difficulty: "easy", order: 33, after: "fur-elise" },
  { id: "carol-of-the-bells-intermediaire", difficulty: "intermediate", order: 48, after: "moonlight-sonata" },
] as const;

async function read(file: string): Promise<Uint8Array & { toString(encoding: string): string }> {
  const fs = await import(/* @vite-ignore */ "node:fs" + "");
  const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
  return fs.readFileSync(fileURLToPath(new URL("../../public/" + file, import.meta.url)));
}

describe("Carol of the Bells, three levels", () => {
  it("has exactly three Carol of the Bells entries, none harder than intermediate", () => {
    expect(BUILTIN_SONGS.filter((s) => s.id.startsWith("carol-of-the-bells")).map((s) => s.difficulty).sort()).toEqual(
      ["easy", "intermediate", "very-easy"],
    );
  });

  for (const e of ENTRIES) {
    const load = async () => {
      const song = BUILTIN_SONGS.find((s) => s.id === e.id);
      expect(song, e.id + " listed").toBeTruthy();
      const midi = new Midi(await read(song!.file));
      const tracks = midi.tracks.filter((t) => t.notes.length);
      const avg = (t: (typeof tracks)[number]) => t.notes.reduce((n, x) => n + x.midi, 0) / t.notes.length;
      const [rh, lh] = [...tracks].sort((a, b) => avg(b) - avg(a));
      return { song: song!, midi, tracks, rh, lh };
    };

    it(e.id + ": opening intervals match the reference ostinato", async () => {
      const { rh } = await load();
      const top: number[] = [];
      let last = -1;
      for (const n of [...rh.notes].sort((a, b) => a.ticks - b.ticks)) {
        if (n.ticks === last) top[top.length - 1] = Math.max(top[top.length - 1], n.midi);
        else {
          top.push(n.midi);
          last = n.ticks;
        }
      }
      const first = top.slice(0, 4);
      expect(first.slice(1).map((n, i) => n - first[i]), REFERENCE).toEqual(
        OPENING.slice(1).map((n, i) => n - OPENING[i]),
      );
      expect((first[0] - OPENING[0]) % 12, REFERENCE).toBe(0);
    });

    it(e.id + ": listed at the end of its group, with translated titles and credits", async () => {
      const { song } = await load();
      expect(song.order).toBe(e.order);
      expect(BUILTIN_SONGS[e.order - 1].id).toBe(e.id);
      expect(song.difficulty).toBe(e.difficulty);
      expect(BUILTIN_SONGS[e.order - 2].id).toBe(e.after);
      const next = BUILTIN_SONGS[e.order];
      expect(next?.id.startsWith("lotr-the-shire")).toBe(true);
      if (e.difficulty !== "intermediate") expect(BUILTIN_SONGS[e.order + 1]?.difficulty).not.toBe(e.difficulty);
      else expect(BUILTIN_SONGS[e.order + 1]?.id).toBe("eternia-piano-solo");
      if (e.difficulty === "very-easy") {
        expect(song.title).toBe("Carol of the Bells");
        expect(song.titleLevel).toBeUndefined();
      } else {
        expect(song.titleLevel).toBe(e.difficulty);
        expect(titleWithLevel("Carol of the Bells", e.difficulty, "fr")).toBe(
          e.difficulty === "easy" ? "Carol of the Bells (Facile)" : "Carol of the Bells (Intermédiaire)",
        );
        expect(titleWithLevel("Carol of the Bells", e.difficulty, "en")).toBe(
          e.difficulty === "easy" ? "Carol of the Bells (Easy)" : "Carol of the Bells (Intermediate)",
        );
      }
      expect(song.composer).toBe("Mykola Leontovych");
      expect(songCardCredit(song)).toBe(e.order + " · Leontovych");
      expect((song as typeof song & { reference?: string }).reference).toBe("Reference: Rousseau, https://youtu.be/Z3bNAvaQihA");
    });

    it(e.id + ": C2-C5, both hands, 30-60 s, at most four notes held", async () => {
      const { song, midi, tracks } = await load();
      expect(tracks).toHaveLength(2);
      const notes = midi.tracks.flatMap((t) => t.notes);
      const xml = (await read(song.sheet!)).toString("utf8");
      const steps: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
      const written = [...xml.matchAll(/<pitch>([\s\S]*?)<\/pitch>/g)].map(([, p]) => {
        const get = (t: string) => p.match(new RegExp("<" + t + ">([^<]+)<"))?.[1];
        return 12 * (Number(get("octave")) + 1) + steps[get("step")!] + Number(get("alter") ?? 0);
      });
      expect(written.length).toBe(notes.length);
      for (const p of [...notes.map((n) => n.midi), ...written]) {
        expect(p).toBeGreaterThanOrEqual(36);
        expect(p).toBeLessThanOrEqual(72);
      }
      expect(midi.duration).toBeGreaterThanOrEqual(30);
      expect(midi.duration).toBeLessThanOrEqual(60);
      for (const n of notes) {
        const held = notes.filter((x) => x.ticks <= n.ticks && n.ticks < x.ticks + x.durationTicks);
        expect(held.length).toBeLessThanOrEqual(4);
      }
      expect(xml).toContain("<creator type=\"composer\">Mykola Leontovych</creator>");
      expect(xml).toContain("Reference: Rousseau, https://youtu.be/Z3bNAvaQihA");
    });

    it(e.id + ": left hand matches the level", async () => {
      const { midi, lh } = await load();
      const bars = Math.ceil(Math.max(...midi.tracks.flatMap((t) => t.notes.map((n) => n.ticks + n.durationTicks))) / (midi.header.ppq * 3));
      if (e.difficulty === "very-easy") {
        expect(lh.notes).toHaveLength(bars);
        const ids = lh.notes.map((n) => Math.floor(n.ticks / (midi.header.ppq * 3)));
        expect(new Set(ids).size).toBe(bars);
      } else if (e.difficulty === "intermediate") {
        expect(lh.notes.length).toBeGreaterThan(bars * 2);
      } else {
        expect(lh.notes.length).toBeGreaterThanOrEqual(bars);
      }
    });
  }
});
