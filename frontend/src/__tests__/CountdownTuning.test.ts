import { expect, it, vi } from "vitest";
import { AudioEngine } from "../engine/AudioEngine";

it("tunes both countdown clicks to A=432", () => {
  const frequencies: number[] = [];
  const out = { context: null as unknown, connect: vi.fn() };
  const ctx = {
    state: "running",
    currentTime: 0,
    destination: {},
    createOscillator() {
      return {
        type: "",
        frequency: { setValueAtTime: (f: number) => frequencies.push(f) },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    },
    createGain() {
      return {
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      };
    },
  };
  out.context = ctx;
  vi.stubGlobal("navigator", { userActivation: { hasBeenActive: true } });
  try {
    const engine = { ctx, countdownOut: out };
    AudioEngine.prototype.playCountdownClick.call(engine as never, false);
    AudioEngine.prototype.playCountdownClick.call(engine as never, true);
    expect(frequencies).toHaveLength(2);
    expect(frequencies[0]).toBeCloseTo(864, 1);
    expect(frequencies[1]).toBeCloseTo(1153.3, 1);
  } finally {
    vi.unstubAllGlobals();
  }
});
