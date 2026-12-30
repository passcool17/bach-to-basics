/**
 * MusicXML <-> MIDI in the browser, for the static online version (GitHub Pages),
 * which has no backend. The desktop/Docker version keeps using the server.
 *
 * MusicXML -> MIDI: alphaTab reads the score (already bundled for the sheet view)
 * and writes a MIDI file; its notes are then split into two tracks by staff
 * (staff 1 = right hand, staff 2 = left hand) so the hand colours work.
 * MIDI -> MusicXML: a plain grand-staff score built from the parsed notes
 * (quantised to 16th notes, chords grouped, ties across beats and bars).
 */
import type * as AlphaTabNS from "@coderline/alphatab";
import { Midi } from "@tonejs/midi";
import type { MusicDocument, NoteEvent } from "@bach-to-basics/shared";

/** GitHub Pages builds set PAGES_BASE; those builds have no /api backend. */
export const STATIC_HOSTING: boolean = import.meta.env.VITE_STATIC_HOSTING === "1";

export const ONLINE_UNAVAILABLE = {
  scan: "Importing a PDF or photo of sheet music isn't available in the online version. The built-in songs and MIDI / MusicXML files work.",
  audio:
    "Turning a recording (MP3, WAV…) into notes isn't available in the online version. Open a MIDI or MusicXML file instead.",
  abc: "ABC files aren't available in the online version. Open a MIDI or MusicXML file instead.",
  pdf: "PDF export isn't available in the online version. Use Export > Print to save the sheet music as a PDF.",
  mp3: "MP3 export isn't available in the online version. Use Export > WAV audio instead.",
  fingering: "Automatic finger numbers aren't available in the online version.",
} as const;

export async function musicXmlToMidi(xml: string | ArrayBuffer): Promise<ArrayBuffer> {
  const alphaTab: typeof AlphaTabNS = await import("@coderline/alphatab");
  const bytes = typeof xml === "string" ? new TextEncoder().encode(xml) : new Uint8Array(xml);
  const settings = new alphaTab.Settings();
  const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes, settings);
  const file = new alphaTab.midi.MidiFile();
  file.format = alphaTab.midi.MidiFileFormat.MultiTrack;
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(file, true);
  new alphaTab.midi.MidiFileGenerator(score, settings, handler).generate();
  const midi = new Midi(file.toBinary());

  // Which staff each (tick, pitch) belongs to
  const staffOf = new Map<string, number[]>();
  const ppq = midi.header.ppq;
  score.tracks.forEach((track) =>
    track.staves.forEach((staff, si) => {
      for (const bar of staff.bars)
        for (const voice of bar.voices)
          for (const beat of voice.beats)
            for (const note of beat.notes) {
              if (note.isTieDestination || beat.isRest) continue;
              const key = beat.absolutePlaybackStart + handler.tickShift + ":" + note.realValue;
              const list = staffOf.get(key) ?? [];
              list.push(si);
              staffOf.set(key, list);
            }
    })
  );

  const out = new Midi();
  out.header.fromJSON({ ...midi.header.toJSON(), ppq });
  const right = out.addTrack();
  right.name = "Right hand";
  const left = out.addTrack();
  left.name = "Left hand";
  for (const track of midi.tracks) {
    for (const n of track.notes) {
      const tick = Math.round((n.ticks * ppq) / midi.header.ppq);
      const list = staffOf.get(tick + ":" + n.midi);
      const staff = list && list.length ? list.shift()! : n.midi >= 60 ? 0 : 1;
      const target = staff === 0 ? right : left;
      target.addNote({
        midi: n.midi,
        ticks: tick,
        durationTicks: Math.round((n.durationTicks * ppq) / midi.header.ppq),
        velocity: n.velocity,
      });
    }
    for (const cc of Object.values(track.controlChanges))
      for (const c of cc) right.addCC({ number: c.number, ticks: c.ticks, value: c.value });
  }
  // Drop an empty left-hand track so a one-staff piece stays "unknown" hands rather than wrong
  if (left.notes.length === 0) out.tracks.splice(out.tracks.indexOf(left), 1);
  if (right.notes.length === 0 && out.tracks.includes(right))
    out.tracks.splice(out.tracks.indexOf(right), 1);
  const buf = out.toArray();
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

// ── MIDI -> MusicXML ────────────────────────────────────────────────────────

const SHARP_SPELL = [
  ["C", 0],
  ["C", 1],
  ["D", 0],
  ["D", 1],
  ["E", 0],
  ["F", 0],
  ["F", 1],
  ["G", 0],
  ["G", 1],
  ["A", 0],
  ["A", 1],
  ["B", 0],
] as const;
const FLAT_SPELL = [
  ["C", 0],
  ["D", -1],
  ["D", 0],
  ["E", -1],
  ["E", 0],
  ["F", 0],
  ["G", -1],
  ["G", 0],
  ["A", -1],
  ["A", 0],
  ["B", -1],
  ["B", 0],
] as const;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Piece {
  start: number; // in grid units
  end: number;
  midi: number;
  tieStart: boolean; // continues from previous piece
  tieStop: boolean; // continues into next piece
}

const TYPE_FOR: [number, string, boolean][] = [
  // grid units (16ths), type, dotted
  [16, "whole", false],
  [12, "half", true],
  [8, "half", false],
  [6, "quarter", true],
  [4, "quarter", false],
  [3, "eighth", true],
  [2, "eighth", false],
  [1, "16th", false],
];

function typeOf(len: number): { type: string; dotted: boolean } | null {
  const t = TYPE_FOR.find(([l]) => l === len);
  return t ? { type: t[1], dotted: t[2] } : null;
}

/** Split [start,end) into chunks that never cross a bar line and have a plain note type */
function splitSpan(start: number, end: number, barLen: number): [number, number][] {
  const out: [number, number][] = [];
  let pos = start;
  while (pos < end) {
    const barEnd = (Math.floor(pos / barLen) + 1) * barLen;
    const limit = Math.min(end, barEnd);
    let len = limit - pos;
    // prefer chunks that start on a beat when possible
    const fit = TYPE_FOR.find(([l]) => l <= len && (pos % l === 0 || l <= 2));
    len = fit ? fit[0] : 1;
    out.push([pos, pos + len]);
    pos += len;
  }
  return out;
}

function staffXml(
  notes: NoteEvent[],
  ppq: number,
  barLen: number,
  totalBars: number,
  staffNo: number,
  useFlats: boolean
): string[] {
  const grid = ppq / 4; // one 16th
  // quantise
  const q = notes
    .map((n) => {
      const start = Math.round(n.startTick / grid);
      const end = Math.max(start + 1, Math.round((n.startTick + n.durationTick) / grid));
      return { start, end, midi: n.midi };
    })
    .sort((a, b) => a.start - b.start || a.midi - b.midi);

  // group notes with same start+end as chords
  type Chord = { start: number; end: number; midis: number[] };
  const chords: Chord[] = [];
  for (const n of q) {
    const last = chords[chords.length - 1];
    if (last && last.start === n.start && last.end === n.end) {
      if (!last.midis.includes(n.midi)) last.midis.push(n.midi);
    } else chords.push({ start: n.start, end: n.end, midis: [n.midi] });
  }

  // voices: greedy, a chord goes to the first voice free at its start
  const voices: Chord[][] = [];
  const freeAt: number[] = [];
  for (const c of chords) {
    let v = freeAt.findIndex((f) => f <= c.start);
    if (v < 0) {
      if (voices.length < 4) {
        v = voices.length;
        voices.push([]);
        freeAt.push(0);
      } else {
        v = freeAt.indexOf(Math.min(...freeAt));
        // cut the previous chord in that voice
        const prev = voices[v][voices[v].length - 1];
        if (prev && prev.end > c.start) prev.end = Math.max(prev.start + 1, c.start);
        if (prev && prev.end <= prev.start) voices[v].pop();
      }
    }
    voices[v].push(c);
    freeAt[v] = c.end;
  }
  if (voices.length === 0) voices.push([]);

  const spell = useFlats ? FLAT_SPELL : SHARP_SPELL;
  const noteXml = (midi: number, len: number, chord: boolean, tieS: boolean, tieT: boolean) => {
    const [step, alter] = spell[midi % 12];
    const octave = Math.floor(midi / 12) - 1;
    const t = typeOf(len)!;
    return (
      "<note>" +
      (chord ? "<chord/>" : "") +
      `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch>` +
      `<duration>${len}</duration>` +
      (tieS ? '<tie type="stop"/>' : "") +
      (tieT ? '<tie type="start"/>' : "") +
      `<voice>${0}</voice>`.replace("0", String(staffNo * 10)) +
      `<type>${t.type}</type>` +
      (t.dotted ? "<dot/>" : "") +
      (alter ? `<accidental>${alter < 0 ? "flat" : "sharp"}</accidental>` : "") +
      (tieS || tieT
        ? "<notations>" +
          (tieS ? '<tied type="stop"/>' : "") +
          (tieT ? '<tied type="start"/>' : "") +
          "</notations>"
        : "") +
      "</note>"
    );
  };

  const totalLen = totalBars * barLen;
  const bars: string[] = Array.from({ length: totalBars }, () => "");
  voices.forEach((voice, vi) => {
    // build pieces per bar: notes split + rests
    const pieces: (Piece & { rest?: boolean; chordMidis?: number[] })[] = [];
    let cursor = 0;
    const pushRest = (a: number, b: number) => {
      for (const [s, e] of splitSpan(a, b, barLen))
        pieces.push({ start: s, end: e, midi: -1, tieStart: false, tieStop: false, rest: true });
    };
    for (const c of voice) {
      const start = Math.min(c.start, totalLen);
      const end = Math.min(c.end, totalLen);
      if (start >= totalLen) break;
      if (start > cursor) pushRest(cursor, start);
      const s0 = Math.max(start, cursor);
      if (end <= s0) continue;
      const spans = splitSpan(s0, end, barLen);
      spans.forEach(([s, e], i) =>
        pieces.push({
          start: s,
          end: e,
          midi: c.midis[0],
          chordMidis: c.midis,
          tieStart: i > 0,
          tieStop: i < spans.length - 1,
        })
      );
      cursor = end;
    }
    if (cursor < totalLen) pushRest(cursor, totalLen);
    for (const p of pieces) {
      const bar = Math.floor(p.start / barLen);
      if (bar >= totalBars) continue;
      const len = p.end - p.start;
      const v = `<voice>${vi + 1}</voice>`;
      let xml: string;
      if (p.rest) {
        const t = typeOf(len)!;
        xml = `<note><rest/><duration>${len}</duration>${v}<type>${t.type}</type>${t.dotted ? "<dot/>" : ""}</note>`;
      } else {
        xml = (p.chordMidis ?? [p.midi])
          .map((m, i) =>
            noteXml(m, len, i > 0, p.tieStart, p.tieStop).replace(/<voice>\d+<\/voice>/, v)
          )
          .join("");
      }
      if (vi > 0 && p.start % barLen === 0)
        bars[bar] += `<backup><duration>${barLen}</duration></backup>`;
      bars[bar] += xml;
    }
  });
  return bars;
}

export function midiDocToMusicXml(doc: MusicDocument, useFlats = false): string {
  const ppq = doc.ppq || 480;
  const ts = doc.timeSignatures[0] ?? { numerator: 4, denominator: 4 };
  const barLen = Math.max(1, Math.round((ts.numerator * 4 * 4) / ts.denominator)) || 16; // in 16ths
  const notes = doc.notes ?? [];
  const grid = ppq / 4;
  const lastEnd = notes.reduce(
    (m, n) => Math.max(m, Math.round((n.startTick + n.durationTick) / grid)),
    0
  );
  const totalBars = Math.max(1, Math.ceil(lastEnd / barLen));

  const left = notes.filter((n) => n.hand === "left");
  const right = notes.filter((n) => n.hand !== "left");
  // unknown hands: split at middle C
  const unknown = notes.every((n) => n.hand === "unknown" || !n.hand);
  const rh = unknown ? notes.filter((n) => n.midi >= 60) : right;
  const lh = unknown ? notes.filter((n) => n.midi < 60) : left;

  const attrs =
    "<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>" +
    ts.numerator +
    "</beats><beat-type>" +
    ts.denominator +
    '</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
  const rBars = staffXml(rh, ppq, barLen, totalBars, 0, useFlats);
  const lBars = staffXml(lh, ppq, barLen, totalBars, 0, useFlats);
  const measures: string[] = [];
  for (let b = 0; b < totalBars; b++) {
    measures.push(
      '<measure number="' +
        (b + 1) +
        '">' +
        (b === 0 ? attrs : "") +
        rBars[b].replace(/<voice>(\d+)<\/voice>/g, "<voice>$1</voice><staff>1</staff>") +
        "<backup><duration>" +
        barLen +
        "</duration></backup>" +
        lBars[b].replace(
          /<voice>(\d+)<\/voice>/g,
          (_m, v) => "<voice>" + (Number(v) + 4) + "</voice><staff>2</staff>"
        ) +
        "</measure>"
    );
  }
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<score-partwise version="3.1"><work><work-title>' +
    esc(doc.title || "Untitled") +
    '</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>' +
    '<part id="P1">' +
    measures.join("") +
    "</part></score-partwise>"
  );
}

// ── Transposed MusicXML export, in the browser ───────────────────────────────

const STEPS = ["C", "D", "E", "F", "G", "A", "B"];
const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
// spellings by pitch class for each key signature (-7..7), sharps or flats
const SHARP_NAMES: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [2, 0],
  [3, 0],
  [3, 1],
  [4, 0],
  [4, 1],
  [5, 0],
  [5, 1],
  [6, 0],
];
const FLAT_NAMES: [number, number][] = [
  [0, 0],
  [1, -1],
  [1, 0],
  [2, -1],
  [2, 0],
  [3, 0],
  [4, -1],
  [4, 0],
  [5, -1],
  [5, 0],
  [6, -1],
  [6, 0],
];

/**
 * The MusicXML moved by `semitones`, with the key signatures moved to match and
 * accidentals rewritten for the new key. Good enough for an export of the song
 * as it is played; the server version (music21) stays in charge when there is one.
 */
export function transposeMusicXml(xml: string, semitones: number, useFlats: boolean): string {
  if (!semitones) return xml;
  const keyShift = (fifths: number) => {
    let k = fifths + 7 * semitones;
    k = ((((k + 7) % 12) + 12) % 12) - 7; // -7..4
    if (k === -7 && !useFlats) k = 5;
    if (k === 5 && useFlats) k = -7;
    if (k === -6 && !useFlats) k = 6;
    if (k === 6 && useFlats) k = -6;
    return k;
  };
  // key signature in force, per part, updated as we walk the document
  let fifths = 0;
  const token =
    /<key\b[^>]*>[\s\S]*?<\/key>|<pitch\b[^>]*>[\s\S]*?<\/pitch>|<root\b[^>]*>[\s\S]*?<\/root>|<bass\b[^>]*>[\s\S]*?<\/bass>/g;
  return xml
    .replace(token, (m) => {
      if (m.startsWith("<key")) {
        return m.replace(/<fifths>(-?\d+)<\/fifths>/, (_f, v) => {
          fifths = keyShift(Number(v));
          return `<fifths>${fifths}</fifths>`;
        });
      }
      const flats = fifths < 0 || (fifths === 0 && useFlats);
      const names = flats ? FLAT_NAMES : SHARP_NAMES;
      return m.replace(
        /<step>([A-G])<\/step>\s*(?:<alter>(-?[\d.]+)<\/alter>)?\s*(?:<octave>(-?\d+)<\/octave>)?/,
        (_p, step: string, alter: string | undefined, octave: string | undefined) => {
          const si = STEPS.indexOf(step);
          const a = alter !== undefined ? Math.round(Number(alter)) : 0;
          const oct = octave !== undefined ? Number(octave) : null;
          const abs = (oct ?? 4) * 12 + STEP_PC[si] + a + semitones;
          const pc = ((abs % 12) + 12) % 12;
          const [ns, na] = names[pc];
          let no = Math.floor(abs / 12);
          // keep the octave consistent with the spelled step
          const spelled = no * 12 + STEP_PC[ns] + na;
          if (spelled > abs) no -= 1;
          if (spelled < abs && spelled + 12 <= abs) no += 1;
          let out = `<step>${STEPS[ns]}</step>`;
          if (na !== 0 || alter !== undefined) out += `<alter>${na}</alter>`;
          if (oct !== null) out += `<octave>${no}</octave>`;
          return out;
        }
      );
    })
    .replace(/<note\b[\s\S]*?<\/note>/g, (note) => {
      // rewrite the printed accidental to match the new alter
      const am = note.match(/<alter>(-?\d+)<\/alter>/);
      if (!/<accidental\b/.test(note)) return note;
      const a = am ? Number(am[1]) : 0;
      const name =
        a === 0
          ? "natural"
          : a === 1
            ? "sharp"
            : a === -1
              ? "flat"
              : a === 2
                ? "double-sharp"
                : a === -2
                  ? "flat-flat"
                  : null;
      if (!name) return note;
      return note.replace(
        /<accidental\b([^>]*)>[^<]*<\/accidental>/,
        (_x, attrs) => `<accidental${attrs}>${name}</accidental>`
      );
    });
}

/** Error text for the user, without the "Error:" prefix that String(err) adds */
export function friendlyError(err: unknown): string {
  if (err instanceof Error) {
    // fetch() rejects with "Failed to fetch" / "Load failed" when no server answers
    if (/failed to fetch|load failed|networkerror/i.test(err.message))
      return "Couldn't reach the server. Check your connection and try again.";
    return err.message.replace(/^Error: /, "");
  }
  return String(err).replace(/^Error: /, "");
}
