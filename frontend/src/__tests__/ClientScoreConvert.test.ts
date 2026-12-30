import { describe, it, expect } from "vitest";

import { Midi } from "@tonejs/midi";
const fs = await import(/* @vite-ignore */ "node:fs" + "");
const { readFileSync, readdirSync } = fs;
import { musicXmlToMidi } from "../utils/clientScoreConvert";

const dir = "public/songs/";

describe("MusicXML -> MIDI in the browser", () => {
  it("gives the same notes and two hand tracks as the shipped MIDI", async () => {
    const bad: string[] = [];
    for (const f of readdirSync(dir).filter((f: string) => f.endsWith(".musicxml"))) {
      const ref = new Midi(readFileSync(dir + f.replace(/\.musicxml$/, ".mid")));
      const got = new Midi(await musicXmlToMidi(readFileSync(dir + f, "utf8")));
      const norm = (m: Midi) => m.tracks.flatMap((t) => t.notes.map((n) => String(n.midi))).sort();
      const a = norm(ref),
        b = norm(got);
      const noteTracks = got.tracks.filter((t) => t.notes.length).length;
      const missing = a.filter((x) => !b.includes(x)).length + Math.abs(a.length - b.length);
      if (missing > a.length * 0.05 || noteTracks !== 2)
        bad.push(`${f} ref ${a.length} got ${b.length} tracks ${noteTracks}`);
    }
    expect(bad).toEqual([]);
  });
});

describe("MIDI -> MusicXML in the browser", () => {
  it("writes a grand staff that alphaTab reads back with the same notes", async () => {
    const alphaTab = await import("@coderline/alphatab");
    const { midiDocToMusicXml } = await import("../utils/clientScoreConvert");
    const m = new Midi(readFileSync(dir + "frere-jacques.mid"));
    const notes = m.tracks.flatMap((t, ti) =>
      t.notes.map((n, i) => ({
        id: ti + "-" + i,
        midi: n.midi,
        pitch: "",
        startTick: n.ticks,
        durationTick: n.durationTicks,
        startSeconds: n.time,
        endSeconds: n.time + n.duration,
        hand: ti === 0 ? "left" : "right",
        finger: null,
        velocity: 90,
        channel: 0,
      }))
    );
    const xml = midiDocToMusicXml({
      title: "Frère Jacques",
      notes,
      ppq: m.header.ppq,
      timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    } as never);
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(
      new TextEncoder().encode(xml),
      new alphaTab.Settings()
    );
    let count = 0;
    for (const t of score.tracks)
      for (const st of t.staves)
        for (const b of st.bars)
          for (const v of b.voices)
            for (const be of v.beats) count += be.notes.filter((x) => !x.isTieDestination).length;
    expect(score.tracks[0].staves.length).toBe(2);
    expect(count).toBe(notes.length);
  });
});

describe("transposed MusicXML export in the browser", () => {
  it("moves every pitch by the requested semitones and the key signature with it", async () => {
    const alphaTab = await import("@coderline/alphatab");
    const { transposeMusicXml } = await import("../utils/clientScoreConvert");
    const xml = readFileSync(dir + "frere-jacques.musicxml", "utf8");
    const pitches = (x: string) => {
      const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(
        new TextEncoder().encode(x),
        new alphaTab.Settings()
      );
      const out: number[] = [];
      for (const t of score.tracks)
        for (const st of t.staves)
          for (const b of st.bars)
            for (const v of b.voices)
              for (const be of v.beats) for (const n of be.notes) out.push(n.realValue);
      return out;
    };
    const before = pitches(xml);
    const up = transposeMusicXml(xml, 2, false);
    expect(pitches(up)).toEqual(before.map((p) => p + 2));
    expect(up).toMatch(/<fifths>2<\/fifths>/);
    const down = transposeMusicXml(xml, -3, true);
    expect(pitches(down)).toEqual(before.map((p) => p - 3));
  });
});
