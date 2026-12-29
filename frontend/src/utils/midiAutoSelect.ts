/**
 * Which MIDI input to use when none was chosen by hand (Piano Hero 37).
 *
 * On Linux (ALSA), the browser lists the system "Midi Through Port-0" before the
 * real keyboard, and virtual ports (loopMIDI, rtpMIDI...) can show up too. Those
 * are skipped; a Yamaha / PSS / "Digital Keyboard" port is preferred.
 */
export type MidiInputInfo = { id: string; name: string; state?: string };
export type RememberedDevice = { id: string | null; name: string | null };

/** Ports that are never a real keyboard. */
export const SKIP_INPUT = /through|virtual|rtpmidi/i;
/** Ports that look like Pascal's Yamaha PSS-A50. */
export const PREFER_INPUT = /digital keyboard|yamaha|pss/i;

const isConnected = (i: MidiInputInfo) => i.state === undefined || i.state === "connected";

/** Real, connected inputs, in the order the browser lists them. */
export function realInputs<T extends MidiInputInfo>(inputs: T[]): T[] {
  return inputs.filter((i) => isConnected(i) && !SKIP_INPUT.test(i.name ?? ""));
}

/**
 * The remembered input if it is still there (by id, then by exact name),
 * otherwise the preferred real input, otherwise the first real input.
 * Returns null when only skipped ports (or nothing) are present.
 */
export function pickMidiInput<T extends MidiInputInfo>(
  inputs: T[],
  remembered: RememberedDevice | null
): T | null {
  const present = inputs.filter(isConnected);
  if (remembered && (remembered.id || remembered.name)) {
    const byId = remembered.id ? present.find((i) => i.id === remembered.id) : undefined;
    if (byId) return byId;
    const byName = remembered.name ? present.find((i) => i.name === remembered.name) : undefined;
    if (byName) return byName;
  }
  const real = realInputs(present);
  return real.find((i) => PREFER_INPUT.test(i.name ?? "")) ?? real[0] ?? null;
}
