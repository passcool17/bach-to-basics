import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS, songCardCredit } from "../songs/builtinSongs";
import { localizedSongTitle, titleWithLevel } from "../songs/songTitles";

// Well-known Shire theme by Howard Shore ("In Dreams" / "Concerning Hobbits"),
// written here in C major. Listening reference only: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk
const REFERENCE = "https://youtu.be/yuboWIBPDvk (Patrik Pietschmann, The Shire Theme from about 0:02)";
const OPENING = [60, 62, 64, 67, 64, 62, 60]; // C4 D4 E4 G4 E4 D4 C4
const ENTRIES = [
  { id: "lotr-the-shire", difficulty: "very-easy", order: 17, after: "carol-of-the-bells" },
  { id: "lotr-the-shire-facile", difficulty: "easy", order: 34, after: "carol-of-the-bells-facile" },
  { id: "lotr-the-shire-intermediaire", difficulty: "intermediate", order: 49, after: "carol-of-the-bells-intermediaire" },
] as const;

async function read(file: string): Promise<Uint8Array & { toString(encoding: string): string }> {
  const fs = await import(/* @vite-ignore */ "node:fs" + "");
  const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
  return fs.readFileSync(fileURLToPath(new URL("../../public/" + file, import.meta.url)));
}

describe("The Lord of the Rings — The Shire, three levels", () => {
  it("has exactly three The Lord of the Rings — The Shire entries, none harder than intermediate", () => {
    expect(BUILTIN_SONGS.filter((s) => s.id.startsWith("lotr-the-shire")).map((s) => s.difficulty).sort()).toEqual(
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

    it(e.id + ": opening intervals match the known Shire theme", async () => {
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
      const first = top.slice(0, 7);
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
      if (e.id !== "lotr-the-shire-intermediaire") expect(next?.difficulty).not.toBe(e.difficulty);
      else expect(next?.id).toBe("eternia-piano-solo");
      if (e.difficulty === "very-easy") {
        expect(song.title).toBe("The Lord of the Rings — The Shire");
        expect(song.titleLevel).toBeUndefined();
      } else {
        expect(song.titleLevel).toBe(e.difficulty);
        expect(titleWithLevel("The Lord of the Rings — The Shire", e.difficulty, "fr")).toBe(
          e.difficulty === "easy" ? "The Lord of the Rings — The Shire (Facile)" : "The Lord of the Rings — The Shire (Intermédiaire)",
        );
        expect(titleWithLevel("The Lord of the Rings — The Shire", e.difficulty, "en")).toBe(
          e.difficulty === "easy" ? "The Lord of the Rings — The Shire (Easy)" : "The Lord of the Rings — The Shire (Intermediate)",
        );
      }
      expect(localizedSongTitle(song.title)).toBe(song.title);
      expect(song.composer).toBe("Howard Shore");
      expect(songCardCredit(song)).toBe(e.order + " · Shore");
      expect((song as typeof song & { reference?: string }).reference).toBe("Reference: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk");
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
      expect(xml).toContain("<creator type=\"composer\">Howard Shore</creator>");
      expect(xml).toContain("Reference: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk");
    });

    it(e.id + ": left hand matches the level", async () => {
      const { midi, rh, lh } = await load();
      const ppq = midi.header.ppq;
      const bars = Math.ceil(Math.max(...midi.tracks.flatMap((t) => t.notes.map((n) => n.ticks + n.durationTicks))) / (ppq * 4));
      const roots = [48, 40, 41, 43, 48, 40, 41, 43, 48, 41, 43, 48]; // C E F G
      expect(bars).toBe(roots.length);
      if (e.difficulty === "very-easy") {
        expect(lh.notes).toHaveLength(bars);
        lh.notes.forEach((n, i) => {
          expect(n.ticks).toBe(i * 4 * ppq);
          expect(n.midi % 12).toBe(roots[i] % 12);
        });
      } else if (e.difficulty === "easy") {
        expect(lh.notes.length).toBeGreaterThan(bars);
        expect(lh.notes.length).toBeLessThanOrEqual(bars * 2);
        for (const n of lh.notes) expect(n.midi % 12).toBe(roots[Math.floor(n.ticks / (ppq * 4))] % 12);
        const sorted = [...rh.notes].sort((x, y) => x.ticks - y.ticks);
        expect(sorted.slice(0, 4).map((n) => n.ticks / ppq)).toEqual([0, 1.5, 2, 2.5]);
        const veryEasy = new Midi(await read("songs/lotr-the-shire.mid"));
        const ver = [...veryEasy.tracks].filter((x) => x.notes.length).sort(
          (x, y) =>
            y.notes.reduce((n, q) => n + q.midi, 0) / y.notes.length -
            x.notes.reduce((n, q) => n + q.midi, 0) / x.notes.length,
        )[0];
        expect(rh.notes.length).toBeGreaterThan(ver.notes.length);
      } else {
        expect(lh.notes.length).toBeGreaterThan(bars * 2);
        const patterns = new Set(lh.notes.map((n) => n.midi));
        expect(patterns.size).toBeGreaterThan(5);
      }
    });
  }
});
