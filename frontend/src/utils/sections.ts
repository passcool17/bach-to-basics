/**
 * Guided section learning (Piano Hero 37): split a song into 3 or 4 natural
 * sections aligned to measure lines, never cutting through a sounding note.
 * Pure functions, unit tested.
 */
import { computeMeasureSeconds } from "@bach-to-basics/shared";

export interface SongSection {
  /** 0-based section index */
  index: number;
  /** Loop start, seconds (doc time) */
  start: number;
  /** Loop end, seconds (doc time) */
  end: number;
}

type Note = { startSeconds: number; endSeconds: number };
type Doc = {
  notes: Note[];
  timeSignatures: { tick: number; numerator: number; denominator: number }[];
  tempoMap: { tick: number; bpm: number }[];
  ppq: number;
  totalDuration: number;
};

const EPS = 1e-3;

/** Does a note start before t and still sound after t? */
function cutsNote(notes: Note[], t: number): boolean {
  return notes.some((n) => n.startSeconds < t - EPS && n.endSeconds > t + EPS);
}

export function splitSections(doc: Doc): SongSection[] {
  const total = doc.totalDuration;
  const notes = doc.notes ?? [];
  if (!(total > 0) || notes.length === 0) return [];
  let measures: number[];
  try {
    measures = computeMeasureSeconds(doc.timeSignatures, doc.tempoMap, doc.ppq, total);
  } catch {
    measures = [];
  }
  measures = measures.filter((m) => m > EPS && m < total - EPS);

  // Candidate cut points: measure lines that don't cut a note; otherwise the
  // starts of note groups (a new group after a short gap), which never cut a note.
  let cands = measures.filter((m) => !cutsNote(notes, m));
  if (cands.length < 2) {
    const starts = [...new Set(notes.map((n) => Math.round(n.startSeconds * 1000) / 1000))].sort(
      (a, b) => a - b
    );
    cands = starts.filter((t) => t > EPS && t < total - EPS && !cutsNote(notes, t));
  }
  const inner = measures.length >= 2 ? measures.length : cands.length + 1;
  const count = inner >= 7 ? 4 : 3; // 8+ measures -> 4 sections
  const cuts: number[] = [];
  let prev = 0;
  for (let k = 1; k < count; k++) {
    const target = (total * k) / count;
    const left = count - k; // sections still to place after this cut
    const pool = cands.filter(
      (c) => c > prev + EPS && cands.filter((x) => x > c + EPS).length >= left - 1
    );
    if (!pool.length) break;
    const best = pool.reduce((b, c) => (Math.abs(c - target) < Math.abs(b - target) ? c : b));
    cuts.push(best);
    prev = best;
  }
  const bounds = [0, ...cuts, total];
  const out: SongSection[] = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    // Start a little before the first note / measure line so nothing is skipped
    const start = i === 0 ? 0 : Math.max(0, bounds[i] - 0.02);
    out.push({ index: i, start, end: bounds[i + 1] });
  }
  return out;
}
