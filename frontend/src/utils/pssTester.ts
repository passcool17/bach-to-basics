/**
 * "Test my PSS-A50": tracks which of the 37 keys (C2-C5, MIDI 36-72) were played.
 */
export const PSS_LOW = 36;
export const PSS_HIGH = 72;
export const PSS_KEYS = PSS_HIGH - PSS_LOW + 1;

const WHITE = new Set([0, 2, 4, 5, 7, 9, 11]);
export const isWhiteKey = (midi: number) => WHITE.has(((midi % 12) + 12) % 12);

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export function keyName(midi: number): string {
  return NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

/** Add a played key; keys outside C2-C5 are ignored. Returns a new set. */
export function markTested(tested: ReadonlySet<number>, midi: number): Set<number> {
  const next = new Set(tested);
  if (Number.isInteger(midi) && midi >= PSS_LOW && midi <= PSS_HIGH) next.add(midi);
  return next;
}

export function testedCount(tested: ReadonlySet<number>): number {
  let n = 0;
  for (const m of tested) if (m >= PSS_LOW && m <= PSS_HIGH) n++;
  return n;
}
