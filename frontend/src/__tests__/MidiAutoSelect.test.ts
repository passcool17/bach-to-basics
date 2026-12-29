import { describe, expect, it } from "vitest";
import { pickMidiInput } from "../utils/midiAutoSelect";

// Pascal's mini PC (Brave, Linux): ALSA lists "Midi Through Port-0" first.
const THROUGH = { id: "t0", name: "Midi Through Port-0", state: "connected" };
const PSS = { id: "k1", name: "Digital Keyboard MIDI 1", state: "connected" };

describe("pickMidiInput", () => {
  it("skips Midi Through and picks the Digital Keyboard (PSS-A50)", () => {
    expect(pickMidiInput([THROUGH, PSS], null)?.name).toBe("Digital Keyboard MIDI 1");
  });

  it("skips virtual and rtpMIDI ports", () => {
    const virt = { id: "v", name: "Virtual MIDI Port", state: "connected" };
    const rtp = { id: "r", name: "rtpmidi Network", state: "connected" };
    const other = { id: "o", name: "Keystation 49", state: "connected" };
    expect(pickMidiInput([virt, rtp, other], null)?.name).toBe("Keystation 49");
  });

  it("prefers Yamaha / PSS even when listed after another real input", () => {
    const other = { id: "o", name: "Keystation 49", state: "connected" };
    const yam = { id: "y", name: "Yamaha PSS-A50", state: "connected" };
    expect(pickMidiInput([other, yam], null)?.id).toBe("y");
  });

  it("falls back to the first real input when none is preferred", () => {
    const a = { id: "a", name: "Keystation 49", state: "connected" };
    const b = { id: "b", name: "Launchkey", state: "connected" };
    expect(pickMidiInput([THROUGH, a, b], null)?.id).toBe("a");
  });

  it("returns null when only skipped ports exist", () => {
    expect(pickMidiInput([THROUGH], null)).toBeNull();
    expect(pickMidiInput([], null)).toBeNull();
  });

  it("ignores disconnected ports", () => {
    const gone = { ...PSS, state: "disconnected" };
    expect(pickMidiInput([THROUGH, gone], null)).toBeNull();
  });

  it("reuses the remembered input by id, then by name", () => {
    const other = { id: "o", name: "Keystation 49", state: "connected" };
    expect(pickMidiInput([THROUGH, PSS, other], { id: "o", name: "Keystation 49" })?.id).toBe("o");
    expect(pickMidiInput([THROUGH, PSS, other], { id: "old-id", name: "Keystation 49" })?.id).toBe(
      "o"
    );
  });

  it("falls back to auto-selection when the remembered input is gone", () => {
    expect(pickMidiInput([THROUGH, PSS], { id: "o", name: "Keystation 49" })?.name).toBe(
      "Digital Keyboard MIDI 1"
    );
  });

  it("keeps a manually remembered Through port if it is still there", () => {
    expect(pickMidiInput([THROUGH, PSS], { id: "t0", name: "Midi Through Port-0" })?.id).toBe("t0");
  });
});
