import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MusicDocument, NoteEvent } from "@bach-to-basics/shared";

// ── Fake Tone transport: records scheduleOnce callbacks so tests can fire them
// in time order, the way Tone would during playback.
type Scheduled = { delay: number; seq: number; cb: () => void; fired: boolean };
const sched = vi.hoisted(() => ({ items: [] as Scheduled[], seq: 0 }));
const transport = vi.hoisted(() => ({
  seconds: 0,
  bpm: { value: 120 },
  state: "started",
  // Like Tone: cancel() drops every pending scheduled event
  cancel: vi.fn(() => sched.items.forEach((s) => (s.fired = true))),
  start: vi.fn(),
  pause: vi.fn(),
  stop: vi.fn(),
  scheduleRepeat: vi.fn(),
  scheduleOnce: vi.fn((cb: () => void, time: string) => {
    sched.items.push({ delay: Number(time.replace("+", "")), seq: sched.seq++, cb, fired: false });
    return sched.items.length;
  }),
}));

vi.mock("tone", () => ({
  getTransport: () => transport,
  start: vi.fn().mockResolvedValue(undefined),
  Synth: class {
    toDestination() {
      return this;
    }
    triggerAttackRelease() {}
  },
}));

vi.mock("../engine/AudioEngine", () => ({
  AudioEngine: class {
    load = vi.fn().mockResolvedValue(undefined);
    wake = vi.fn().mockResolvedValue(undefined);
    suspend = vi.fn().mockResolvedValue(undefined);
    playNote = vi.fn();
    playMidi = vi.fn();
    stopNote = vi.fn();
    stopScheduledNote = vi.fn();
    stopAll = vi.fn();
    setInstrument = vi.fn().mockResolvedValue(undefined);
  },
}));

// The engine's frame loop uses requestAnimationFrame, which Node lacks
const raf = vi.hoisted(() => ({ next: 1, live: new Set<number>() }));
vi.stubGlobal("requestAnimationFrame", () => {
  const id = raf.next++;
  raf.live.add(id);
  return id;
});
vi.stubGlobal("cancelAnimationFrame", (id: number) => raf.live.delete(id));

import { syncEngine } from "../engine/SyncEngine";
import "../engine/EventBus";
import { countdownBeatMs } from "../engine/countdown";

const note = (
  id: string,
  midi: number,
  start: number,
  hand: NoteEvent["hand"] = "right",
  dur = 0.5
): NoteEvent => ({
  id,
  midi,
  pitch: "C4",
  startTick: 0,
  durationTick: 480,
  startSeconds: start,
  endSeconds: start + dur,
  hand,
  finger: null,
  velocity: 80,
  channel: 0,
});

const doc = (notes: NoteEvent[]): MusicDocument =>
  ({
    id: "t",
    title: "t",
    sourceType: "midi",
    musicXml: null,
    midiBuffer: null,
    notes,
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }],
    totalDuration: 30,
    ppq: 480,
    keySignature: null,
    youtubeId: null,
    youtubeSyncOffset: 0,
    fingeringVersion: "none",
  }) as MusicDocument;

const eng = syncEngine as unknown as { onTick(s: number): void };
const audio = syncEngine.audio as unknown as Record<string, ReturnType<typeof vi.fn>>;

describe("song countdown", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    audio.playCountdownClick = vi.fn();
    syncEngine.setTempoMultiplier(1);
    syncEngine.setLoopPoints(null, null);
    syncEngine.setWaitMode(false);
    syncEngine.setCountdownClick(true);
    await syncEngine.loadDocument(doc([note("a", 60, 0), note("b", 62, 1)]));
  });
  afterEach(() => {
    syncEngine.stop();
    vi.useRealTimers();
  });

  it("uses one beat at the song tempo and playback speed, within limits", () => {
    expect(countdownBeatMs(80, 1)).toBe(750);
    expect(countdownBeatMs(120, 1)).toBe(500);
    expect(countdownBeatMs(100, 0.75)).toBe(800);
    expect(countdownBeatMs(240, 2)).toBe(400);
    expect(countdownBeatMs(40, 0.25)).toBe(1000);
  });

  it("holds the clock through 3, 2, 1 and then starts on Go", async () => {
    await syncEngine.play();
    expect(syncEngine.countdown?.phase).toBe("3");
    eng.onTick(2);
    expect(syncEngine.state.currentSeconds).toBe(0);
    syncEngine.onMidiInput(60, 90);
    expect((syncEngine as unknown as { recentInputs: Map<number, number> }).recentInputs.size).toBe(
      0
    );
    await vi.advanceTimersByTimeAsync(500);
    expect(syncEngine.countdown?.phase).toBe("2");
    await vi.advanceTimersByTimeAsync(500);
    expect(syncEngine.countdown?.phase).toBe("1");
    await vi.advanceTimersByTimeAsync(500);
    expect(syncEngine.countdown?.phase).toBe("go");
    expect(syncEngine.countingDown).toBe(false);
    expect(audio.playCountdownClick).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(500);
    expect(syncEngine.countdown).toBeNull();
  });

  it("restarts the countdown on every loop and stops it on pause", async () => {
    syncEngine.setLoopPoints(0, 5);
    syncEngine.setCountdownClick(false);
    await syncEngine.play();
    await vi.advanceTimersByTimeAsync(1500);
    eng.onTick(5);
    expect(syncEngine.countdown?.phase).toBe("3");
    expect(syncEngine.state.currentSeconds).toBe(0);
    syncEngine.pause();
    expect(syncEngine.countdown).toBeNull();
    await vi.advanceTimersByTimeAsync(3000);
    expect(syncEngine.state.status).toBe("paused");
    await syncEngine.play();
    expect(syncEngine.countdown?.phase).toBe("3");
    expect(audio.playCountdownClick).not.toHaveBeenCalled();
  });

  it("resumes without a countdown after a pause in the middle of the song", async () => {
    await syncEngine.play();
    await vi.advanceTimersByTimeAsync(1500);
    eng.onTick(1);
    syncEngine.pause();
    await syncEngine.play();
    expect(syncEngine.countdown).toBeNull();
    expect(syncEngine.state.status).toBe("playing");
    expect(syncEngine.state.currentSeconds).toBe(1);
  });
});
