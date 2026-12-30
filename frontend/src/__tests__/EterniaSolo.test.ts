import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS, songCardCredit } from "../songs/builtinSongs";

// Eternia (piano solo), Masters of the Universe (2026), music Daniel Pemberton,
// piano solo arrangement by rmxmusicprojects. Page 1 (21 bars), down a perfect fourth.
const ID = "eternia-piano-solo";

async function read(file: string): Promise<Uint8Array & { toString(encoding: string): string }> {
  const fs = await import(/* @vite-ignore */ "node:fs" + "");
  const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
  return fs.readFileSync(fileURLToPath(new URL("../../public/" + file, import.meta.url)));
}

describe("Eternia (piano solo)", () => {
  it("is a new intermediate song #50 and leaves Eternia #1 untouched", () => {
    const song = BUILTIN_SONGS.find((s) => s.id === ID);
    expect(song, ID + " listed").toBeTruthy();
    expect(song!.order).toBe(50);
    expect(song!.difficulty).toBe("intermediate");
    expect(song!.title).toBe("Eternia (piano solo)");
    expect(song!.composer).toBe("Daniel Pemberton");
    expect(song!.arranger).toBe("rmxmusicprojects");
    expect(songCardCredit(song!)).toBe("50 · Pemberton");
    expect(BUILTIN_SONGS).toHaveLength(50);
    const first = BUILTIN_SONGS.find((s) => s.id === "eternia");
    expect(first?.order).toBe(1);
    expect(first?.title).toBe("Eternia");
    expect(first?.composer).toBe("PassCool");
    expect(first?.difficulty).toBe("very-easy");
  });

  it("opening keeps the theme contour, down a perfect fourth", async () => {
    const song = BUILTIN_SONGS.find((s) => s.id === ID);
    expect(song, ID).toBeTruthy();
    const midi = new Midi(await read(song!.file));
    const tracks = midi.tracks.filter((t) => t.notes.length);
    const avg = (t: (typeof tracks)[number]) => t.notes.reduce((n, x) => n + x.midi, 0) / t.notes.length;
    const [rh, lh] = [...tracks].sort((a, b) => avg(b) - avg(a));
    const tops: number[] = [];
    let last = -1;
    for (const n of [...rh.notes].sort((a, b) => a.ticks - b.ticks)) {
      if (n.ticks === last) tops[tops.length - 1] = Math.max(tops[tops.length - 1], n.midi);
      else {
        tops.push(n.midi);
        last = n.ticks;
      }
    }
    // Written top line: C5 C5 B4 C5 D5 E5 D5 E5. Down a fourth: G4 G4 F#4 G4 A4 B4 A4 B4.
    expect(tops.slice(0, 8)).toEqual([67, 67, 66, 67, 69, 71, 69, 71]);
    const lhFirst = [...lh.notes].sort((a, b) => a.ticks - b.ticks)[0];
    expect(lhFirst.midi).toBe(55); // written C4 -> G3
    expect(midi.header.tempos[0].bpm).toBeCloseTo(104, 1);
  });

  it("stays within C2-C5, both hands, 30-60 s, at most four notes held, credits in the sheet", async () => {
    const song = BUILTIN_SONGS.find((s) => s.id === ID);
    expect(song, ID).toBeTruthy();
    const midi = new Midi(await read(song!.file));
    const tracks = midi.tracks.filter((t) => t.notes.length);
    expect(tracks).toHaveLength(2);
    const notes = midi.tracks.flatMap((t) => t.notes);
    const xml = (await read(song!.sheet!)).toString("utf8");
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
    expect(xml).toContain('<creator type="composer">Daniel Pemberton</creator>');
    expect(xml).toContain('<creator type="arranger">rmxmusicprojects</creator>');
  });
});
