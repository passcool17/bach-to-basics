/**
 * Computer keyboard as a piano (Piano Hero 37 option, off by default).
 *
 * Two stacked octaves on the physical keys (KeyboardEvent.code, so the same
 * layout works on QWERTY US and Français Canada):
 *   lower octave  Z X C V B N M (white)  S D G H J (black)
 *   upper octave  Q W E R T Y U I (white)  2 3 5 6 7 (black)
 * Octave shift: 0 = lower C3, upper C4..C5 (C3-C5); -1 = lower C2, upper C3..C4 (C2-C4).
 * Together the two shifts cover the whole 37-key C2-C5 range (MIDI 36-72).
 */

export type OctaveShift = -1 | 0;

/** Physical key code -> semitones above the octave's C, and its short label. */
const LOWER: Record<string, [number, string]> = {
  KeyZ: [0, "Z"],
  KeyS: [1, "S"],
  KeyX: [2, "X"],
  KeyD: [3, "D"],
  KeyC: [4, "C"],
  KeyV: [5, "V"],
  KeyG: [6, "G"],
  KeyB: [7, "B"],
  KeyH: [8, "H"],
  KeyN: [9, "N"],
  KeyJ: [10, "J"],
  KeyM: [11, "M"],
};
const UPPER: Record<string, [number, string]> = {
  KeyQ: [0, "Q"],
  Digit2: [1, "2"],
  KeyW: [2, "W"],
  Digit3: [3, "3"],
  KeyE: [4, "E"],
  KeyR: [5, "R"],
  Digit5: [6, "5"],
  KeyT: [7, "T"],
  Digit6: [8, "6"],
  KeyY: [9, "Y"],
  Digit7: [10, "7"],
  KeyU: [11, "U"],
  KeyI: [12, "I"],
};

export const PIANO_MIN_MIDI = 36; // C2
export const PIANO_MAX_MIDI = 72; // C5

/** Only -1 and 0 are valid; anything else falls back to 0. */
export function normalizeOctaveShift(v: unknown): OctaveShift {
  return v === -1 ? -1 : 0;
}

/** MIDI note for a physical key at this octave shift, or null if not mapped. */
export function computerKeyToMidi(code: string, shift: OctaveShift): number | null {
  const s = normalizeOctaveShift(shift);
  if (code in LOWER) return 48 + 12 * s + LOWER[code][0];
  if (code in UPPER) return 60 + 12 * s + UPPER[code][0];
  return null;
}

/** Octave shift a hotkey asks for, or null if the key is not an octave hotkey. */
export function octaveShiftForHotkey(code: string): OctaveShift | null {
  if (code === "Minus" || code === "ArrowDown") return -1;
  if (code === "Equal" || code === "ArrowUp") return 0;
  return null;
}

/** MIDI -> short computer-key label for every mapped key at this shift. */
export function computerKeyLabels(shift: OctaveShift): Map<number, string> {
  const out = new Map<number, string>();
  for (const code of [...Object.keys(LOWER), ...Object.keys(UPPER)]) {
    const midi = computerKeyToMidi(code, shift);
    if (midi === null) continue;
    out.set(midi, (LOWER[code] ?? UPPER[code])[1]);
  }
  return out;
}

export interface KeyLike {
  code: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: unknown;
}

/** True when the event comes from a text field (typing must not play notes). */
export function isTypingTarget(target: unknown): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  if (!el || typeof el !== "object") return false;
  const tag = (el.tagName ?? "").toUpperCase();
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable === true;
}

export interface GuardState {
  enabled: boolean;
  practice: boolean;
  overlayOpen: boolean;
}

/** Should this keydown be ignored by the computer keyboard? */
export function shouldIgnoreKeyDown(e: KeyLike, g: GuardState): boolean {
  if (!g.enabled || !g.practice || g.overlayOpen) return true;
  if (e.repeat) return true;
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  if (isTypingTarget(e.target)) return true;
  return false;
}

export interface NoteSink {
  press: (midi: number) => void;
  release: (midi: number) => void;
}

/**
 * Tracks which physical keys are held and which MIDI note each one started,
 * so a keyup always releases the exact note its keydown played, even after an
 * octave change. releaseAll() is the stuck-note safety net.
 */
export class HeldComputerKeys {
  private held = new Map<string, number>();
  constructor(private sink: NoteSink) {}

  /** Returns the MIDI note played, or null if the key is not mapped / already held. */
  down(code: string, shift: OctaveShift): number | null {
    if (this.held.has(code)) return null;
    const midi = computerKeyToMidi(code, shift);
    if (midi === null) return null;
    this.held.set(code, midi);
    this.sink.press(midi);
    return midi;
  }

  /** Releases the note this key started. Returns it, or null if it was not held. */
  up(code: string): number | null {
    const midi = this.held.get(code);
    if (midi === undefined) return null;
    this.held.delete(code);
    // Another held key may sound the same note: only stop it when none does
    if (![...this.held.values()].includes(midi)) this.sink.release(midi);
    return midi;
  }

  releaseAll(): number[] {
    const notes = [...new Set(this.held.values())];
    this.held.clear();
    for (const m of notes) this.sink.release(m);
    return notes;
  }

  get size() {
    return this.held.size;
  }
}
