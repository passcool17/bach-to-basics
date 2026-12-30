import { describe, expect, it } from "vitest";
import { Midi } from "@tonejs/midi";
import { BUILTIN_SONGS } from "../songs/builtinSongs";

// Carol of the Bells and the six He's a Pirate and The NeverEnding Story entries: one key cannot be
// pressed twice, so the same pitch must not sound at overlapping times.
const IDS = [
  "hes-a-pirate-v2",
  "neverending-story-v2",
  "hes-a-pirate-facile",
  "neverending-story-facile",
  "hes-a-pirate-intermediaire",
  "neverending-story-intermediaire",
  "carol-of-the-bells",
  "carol-of-the-bells-facile",
  "carol-of-the-bells-intermediaire",
  "lotr-the-shire",
  "lotr-the-shire-facile",
  "lotr-the-shire-intermediaire",
  "eternia-piano-solo",
];

type Ev = { midi: number; start: number; end: number; hand: string };
const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function overlaps(events: Ev[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i];
      const b = events[j];
      if (a.midi === b.midi && a.start < b.end && b.start < a.end) {
        out.push("MIDI " + a.midi + ": " + a.hand + " @" + a.start + " and " + b.hand + " @" + b.start);
      }
    }
  }
  return out;
}

async function read(file: string): Promise<Uint8Array & { toString(encoding: string): string }> {
  const fs = await import(/* @vite-ignore */ "node:fs" + "");
  const { fileURLToPath } = await import(/* @vite-ignore */ "node:url" + "");
  return fs.readFileSync(fileURLToPath(new URL("../../public/" + file, import.meta.url)));
}

function sheetEvents(xml: string): Ev[] {
  const events: Ev[] = [];
  const tag = (s: string, t: string) => s.match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">"))?.[1];
  const divisions = Number(tag(xml, "divisions") ?? 1);
  let bar = 0;
  for (const measure of xml.matchAll(/<measure\b[^>]*>([\s\S]*?)<\/measure>/g)) {
    let cursor = 0;
    let lastStart = 0;
    let length = 0;
    for (const m of measure[1].matchAll(/<(note|backup|forward)>([\s\S]*?)<\/\1>/g)) {
      const [, kind, body] = m;
      const dur = Number(tag(body, "duration") ?? 0) / divisions;
      if (kind === "backup") {
        cursor -= dur;
        continue;
      }
      if (kind === "forward") {
        cursor += dur;
        length = Math.max(length, cursor);
        continue;
      }
      const chord = /<chord\s*\/>/.test(body);
      const start = chord ? lastStart : cursor;
      if (!chord) {
        lastStart = cursor;
        cursor += dur;
      }
      length = Math.max(length, start + dur);
      const pitch = tag(body, "pitch");
      if (pitch) {
        const midi = 12 * (Number(tag(pitch, "octave")) + 1) + STEP[tag(pitch, "step")!] + Number(tag(pitch, "alter") ?? 0);
        events.push({ midi, start: bar + start, end: bar + start + dur, hand: "staff " + tag(body, "staff") });
      }
    }
    bar += length;
  }
  return events;
}

describe("Pirate and NeverEnding Story: no same-pitch overlap", () => {
  for (const id of IDS) {
    it(id + " has no simultaneous or overlapping notes of the same pitch", async () => {
      const song = BUILTIN_SONGS.find((s) => s.id === id);
      expect(song, id).toBeTruthy();
      const midi = new Midi(await read(song!.file));
      const events = midi.tracks.flatMap((t, i) =>
        t.notes.map((n) => ({ midi: n.midi, start: n.ticks, end: n.ticks + n.durationTicks, hand: t.name || "track " + i })),
      );
      expect(events.length).toBeGreaterThan(0);
      const sheet = sheetEvents((await read(song!.sheet!)).toString("utf8"));
      expect(sheet.length).toBe(events.length);
      expect({ midi: overlaps(events), sheet: overlaps(sheet) }).toEqual({ midi: [], sheet: [] });
    });
  }
});
