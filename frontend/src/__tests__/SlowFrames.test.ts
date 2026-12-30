import * as Tone from "tone";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
};
(globalThis as unknown as { window: unknown }).window = globalThis;

const mockTransport = vi.hoisted(() => ({
  seconds: 0,
  bpm: { value: 120 },
  state: "stopped",
  cancel: () => {},
  start: () => {},
  pause: () => {},
  stop: () => {},
  scheduleRepeat: () => {},
  scheduleOnce: () => {},
}));
vi.mock("tone", () => ({
  getTransport: () => mockTransport,
  start: async () => {},
  getContext: () => ({ rawContext: { state: "suspended" } }),
  Synth: class {
    toDestination() {
      return this;
    }
    triggerAttackRelease() {}
  },
}));

vi.stubGlobal("requestAnimationFrame", () => 1);
vi.stubGlobal("cancelAnimationFrame", () => {});
const { heroScore } = await import("../engine/HeroScore");
const { useAppStore } = await import("../store/useAppStore");
const { syncEngine } = await import("../engine/SyncEngine");
const bus = (await import("../engine/EventBus")).default;

vi.spyOn(
  syncEngine.audio as unknown as { playMissThud: () => void },
  "playMissThud"
).mockImplementation(() => {});

const eng = syncEngine as unknown as {
  _state: { status: string; currentSeconds: number };
  clock: { _startOffset: number };
  onTick(seconds: number): void;
};

describe("slow frames", () => {
  beforeEach(async () => {
    const tr = Tone.getTransport() as unknown as Record<string, unknown>;
    for (const name of ["stop", "cancel", "pause", "start", "scheduleRepeat", "scheduleOnce"]) {
      if (typeof tr[name] !== "function")
        Object.defineProperty(tr, name, { value: vi.fn(), configurable: true, writable: true });
    }
    if (!(tr as { bpm?: unknown }).bpm)
      Object.defineProperty(tr, "bpm", {
        value: { value: 120 },
        configurable: true,
        writable: true,
      });
    mem.clear();
    syncEngine.stop();
    syncEngine.setLoopPoints(null, null);
    syncEngine.setWaitMode(false);
    syncEngine.setTempoMultiplier(1);
    heroScore.setListen(false);
    const notes = [1, 2, 9.8].map((start, i) => ({
      id: "s" + i,
      midi: 60 + i * 2,
      pitch: "",
      startTick: i * 480,
      durationTick: 200,
      startSeconds: start,
      endSeconds: start + 0.2,
      hand: "right",
      finger: null,
      velocity: 80,
      channel: 0,
    }));
    const doc = {
      id: "slow-" + Math.random(),
      title: "Slow frames",
      sourceType: "midi",
      musicXml: null,
      midiBuffer: null,
      notes,
      tempoMap: [{ tick: 0, bpm: 120 }],
      timeSignatures: [],
      totalDuration: 10,
      ppq: 480,
    } as never;
    await syncEngine.loadDocument(doc);
    useAppStore.setState({
      document: doc,
      tempoMultiplier: 1,
      waitMode: false,
      settings: {
        ...useAppStore.getState().settings,
        activeHands: new Set(["left", "right"]),
        transposeSemitones: 0,
      },
    });
    heroScore.resetRun();
    Tone.getTransport().seconds = 0;
    eng.clock._startOffset = 0;
    eng._state.status = "playing";
    bus.emit("transport:stateChange", { status: "playing", seconds: 0 });
    clockStarted(true);
  });

  afterEach(() => {
    clockStarted(false);
    syncEngine.stop();
    vi.spyOn(syncEngine.audio, "playMissThud").mockImplementation(() => {});
    vi.useRealTimers();
  });

  function clockStarted(on: boolean) {
    Object.defineProperty(Tone.getTransport(), "state", {
      value: on ? "started" : "stopped",
      configurable: true,
      writable: true,
    });
  }

  it("shows and saves the tally when the last displayed frame is far before the end", () => {
    Tone.getTransport().seconds = 1;
    eng._state.currentSeconds = 1;
    bus.emit("transport:tick", { seconds: 1, tick: 0 });
    syncEngine.onMidiInput(60, 90);
    expect(heroScore.state.hits).toBe(1);

    // No rendered frame arrives between 1 s and the end of the song.
    eng.onTick(10);
    expect(syncEngine.state.status).toBe("stopped");
    expect(heroScore.state.result).not.toBeNull();
    expect(heroScore.state.result?.hits).toBe(1);
    expect([...mem.keys()].some((k) => k.startsWith("piano-hero-gh-best-"))).toBe(true);
  });

  it("does not show a tally when the player stops in the middle", () => {
    Tone.getTransport().seconds = 1;
    syncEngine.onMidiInput(60, 90);
    syncEngine.stop();
    expect(heroScore.state.result).toBeNull();
  });

  for (const speed of [1, 0.5]) {
    it("judges an on-time press as perfect while displayed frames lag, at speed " + speed, () => {
      syncEngine.setTempoMultiplier(speed);
      // Continuous transport time is exactly the note; the last frame was 450 ms ago.
      eng.clock._startOffset = 2;
      Tone.getTransport().seconds = 0;
      eng._state.currentSeconds = 2 - 0.45 * speed;
      syncEngine.onMidiInput(62, 90);
      expect(heroScore.state.lastJudge?.kind).toBe("perfect");
      expect(heroScore.state.hits).toBe(1);
    });
  }

  it("converts a delayed input event timestamp back to transport time", () => {
    // The event occurred 200 ms before the handler ran; at speed 0.5 that is 100 ms of song time.
    syncEngine.setTempoMultiplier(0.5);
    eng.clock._startOffset = 2.1;
    Tone.getTransport().seconds = 0;
    eng._state.currentSeconds = 1.4;
    const now = performance.now();
    (syncEngine.onMidiInput as (...args: unknown[]) => void)(62, 90, false, now - 200);
    expect(heroScore.state.lastJudge?.kind).toBe("perfect");
  });
});
