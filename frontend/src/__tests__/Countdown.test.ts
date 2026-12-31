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

  it.each([
    [130, 1],
    [130, 0.75],
    [60, 1],
    [60, 0.5],
  ])("counts 3, 2, 1 for 2 s each at %i BPM and speed %s", async (bpm, speed) => {
    await syncEngine.loadDocument({
      ...doc([note("a", 60, 0), note("b", 62, 1)]),
      tempoMap: [{ tick: 0, bpm }],
    });
    syncEngine.setTempoMultiplier(speed);
    const start = vi.spyOn((syncEngine as unknown as { clock: { start: (seconds: number) => Promise<void> } }).clock, "start");
    await syncEngine.play();
    // At 50%, the 4 s fall takes 8 s: 2 s of lead-in before the countdown.
    if (speed === 0.5) {
      expect(syncEngine.countdown).toBeNull();
      expect(syncEngine.countingDown).toBe(true);
      expect(syncEngine.leadInSeconds).toBe(-4);
      await vi.advanceTimersByTimeAsync(2000);
    }
    for (const [i, phase] of ["3", "2", "1"].entries()) {
      expect(syncEngine.countdown?.phase).toBe(phase);
      expect(audio.playCountdownClick).toHaveBeenCalledTimes(i + 1);
      await vi.advanceTimersByTimeAsync(1000);
      // Changing the speed during the countdown does not change its timing
      syncEngine.setTempoMultiplier(i === 0 ? 1.5 : speed);
      await vi.advanceTimersByTimeAsync(999);
      expect(syncEngine.countdown?.phase).toBe(phase);
      expect(syncEngine.state.currentSeconds).toBe(0);
      expect(start).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(syncEngine.countdown?.phase).toBe("go");
    expect(start).toHaveBeenCalledWith(0);
    expect(audio.playCountdownClick).toHaveBeenCalledTimes(4);
    syncEngine.startSection(5);
    // This section has no notes, so no extra lead-in is needed.
    for (const phase of ["3", "2", "1"]) {
      expect(syncEngine.countdown?.phase).toBe(phase);
      await vi.advanceTimersByTimeAsync(1999);
      expect(syncEngine.countdown?.phase).toBe(phase);
      expect(syncEngine.state.currentSeconds).toBe(5);
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(syncEngine.countdown?.phase).toBe("go");
    expect(start).toHaveBeenLastCalledWith(5);
    syncEngine.setLoopPoints(0, 5);
    syncEngine.startSection(0);
    const extra = speed === 0.5 ? 2000 : 0;
    await vi.advanceTimersByTimeAsync(6000 + extra);
    eng.onTick(5);
    if (extra) {
      expect(syncEngine.countingDown).toBe(true);
      await vi.advanceTimersByTimeAsync(extra);
    }
    expect(syncEngine.countdown?.phase).toBe("3");
    await vi.advanceTimersByTimeAsync(5999);
    expect(syncEngine.countdown?.phase).toBe("1");
    await vi.advanceTimersByTimeAsync(1);
    expect(syncEngine.countdown?.phase).toBe("go");
    start.mockRestore();
  });

  it.each([
    [4, 1, 0, 0],
    [4, 0.5, 0, 2000],
    [8, 1, 0, 2000],
    [4, 0.5, 3, 0],
  ])("visual lead-in: fall window %s s, speed %s, first note at %s s", async (windowS, speed, first, extra) => {
    syncEngine.setFallWindow(() => windowS);
    try {
      await syncEngine.loadDocument(doc([note("a", 60, first)]));
      syncEngine.setTempoMultiplier(speed);
      await syncEngine.play();
      expect(syncEngine.leadInSeconds).toBeCloseTo(-((6000 + extra) / 1000) * speed);
      expect(first - syncEngine.leadInSeconds!).toBeGreaterThanOrEqual(windowS - 1e-9);
      await vi.advanceTimersByTimeAsync(extra);
      expect(syncEngine.countdown?.phase).toBe("3");
      await vi.advanceTimersByTimeAsync(3000);
      expect(syncEngine.leadInSeconds).toBeCloseTo(-3 * speed);
      expect(syncEngine.state.currentSeconds).toBe(0);
      await vi.advanceTimersByTimeAsync(2999);
      expect(syncEngine.state.currentSeconds).toBe(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(syncEngine.countdown?.phase).toBe("go");
      expect(syncEngine.leadInSeconds).toBeNull();

      syncEngine.startSection(0);
      await vi.advanceTimersByTimeAsync(500);
      syncEngine.pause();
      expect(syncEngine.leadInSeconds).toBeNull();
      expect(syncEngine.countingDown).toBe(false);
    } finally {
      syncEngine.setFallWindow(null);
    }
  });

  it("keeps the Go! overlay at one beat", () => {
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
    await vi.advanceTimersByTimeAsync(2000);
    expect(syncEngine.countdown?.phase).toBe("2");
    await vi.advanceTimersByTimeAsync(2000);
    expect(syncEngine.countdown?.phase).toBe("1");
    await vi.advanceTimersByTimeAsync(2000);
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
    await vi.advanceTimersByTimeAsync(6000);
    eng.onTick(5);
    expect(syncEngine.countdown?.phase).toBe("3");
    expect(syncEngine.state.currentSeconds).toBe(0);
    syncEngine.pause();
    expect(syncEngine.countdown).toBeNull();
    await vi.advanceTimersByTimeAsync(7000);
    expect(syncEngine.state.status).toBe("paused");
    await syncEngine.play();
    expect(syncEngine.countdown?.phase).toBe("3");
    expect(audio.playCountdownClick).not.toHaveBeenCalled();
  });

  it("resumes without a countdown after a pause in the middle of the song", async () => {
    await syncEngine.play();
    await vi.advanceTimersByTimeAsync(6000);
    eng.onTick(1);
    syncEngine.pause();
    await syncEngine.play();
    expect(syncEngine.countdown).toBeNull();
    expect(syncEngine.state.status).toBe("playing");
    expect(syncEngine.state.currentSeconds).toBe(1);
  });
});
